// @ts-nocheck
// This runs on Deno (Supabase Edge Functions) — URL / npm imports are resolved by Deno.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const vapidPublicKey = Deno.env.get("NEXT_PUBLIC_VAPID_PUBLIC_KEY");
const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY");
const vapidEmail = Deno.env.get("VAPID_EMAIL") ?? "mailto:admin@studytraka.com";

if (vapidPublicKey && vapidPrivateKey) {
  webpush.setVapidDetails(vapidEmail, vapidPublicKey, vapidPrivateKey);
}

Deno.serve(async () => {
  try {
    const now = new Date();
    const lookAhead = new Date(now.getTime() + 48 * 60 * 60 * 1000);

    // 1. Fetch upcoming events in the next 48 hours
    const { data: events, error: eventsErr } = await supabase
      .from("schedule_events")
      .select("id, user_id, title, start_time, end_time, event_type, location, course:courses(code)")
      .gte("start_time", now.toISOString())
      .lte("start_time", lookAhead.toISOString());

    if (eventsErr) throw eventsErr;
    if (!events?.length) return new Response("No events", { status: 200 });

    for (const event of events) {
      // 2. Get user reminder preferences
      const { data: prefs } = await supabase
        .from("reminder_preferences")
        .select("*")
        .eq("user_id", event.user_id)
        .maybeSingle();

      // 3. Get per-event override
      const { data: override } = await supabase
        .from("event_reminder_overrides")
        .select("*")
        .eq("user_id", event.user_id)
        .eq("event_id", event.id)
        .maybeSingle();

      if (!prefs && !override) continue;

      const minutesBefore = override?.minutes_before ?? prefs?.default_minutes_before ?? 30;
      const startMs = new Date(event.start_time).getTime();
      const reminderMs = startMs - minutesBefore * 60 * 1000;

      // Fire once reminderTime arrives (30s early tolerance) until event start
      if (now.getTime() < reminderMs - 30 * 1000 || now.getTime() > startMs) {
        continue;
      }

      // 4. Resolve channels
      const emailOn = override?.email_enabled ?? prefs?.email_enabled ?? false;
      const pushOn = override?.web_push_enabled ?? prefs?.web_push_enabled ?? false;
      if (!emailOn && !pushOn) continue;

      // 5. Build message content
      const { data: authData } = await supabase.auth.admin.getUserById(event.user_id);
      const toEmail = prefs?.email_override || authData?.user?.email;

      const startStr = new Date(event.start_time).toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
      });

      const title = `⏰ ${event.title} starts in ${minutesBefore} min`;
      const bodyTxt = [
        `Your event "${event.title}"${event.course?.code ? ` (${event.course.code})` : ""} starts at ${startStr}.`,
        event.location ? `Location: ${event.location}` : "",
      ]
        .filter(Boolean)
        .join("\n");

      // 6. Send email
      if (emailOn && toEmail) {
        await sendWithLog(event, "email", () => sendEmail(toEmail, title, bodyTxt));
      }

      // 7. Send web push to all subscribed devices with proper VAPID + aes128gcm encryption
      if (pushOn) {
        if (!vapidPublicKey || !vapidPrivateKey) {
          console.error("[send-reminders] VAPID keys not set");
          continue;
        }

        const { data: subs } = await supabase
          .from("push_subscriptions")
          .select("endpoint, p256dh, auth")
          .eq("user_id", event.user_id);

        if (subs?.length) {
          const pushPayload = JSON.stringify({
            title,
            body: bodyTxt,
            url: "/dashboard/schedule",
            tag: `event-${event.id}`,
          });

          await sendWithLog(event, "web_push", async () => {
            const results = await Promise.allSettled(
              subs.map((sub) =>
                webpush.sendNotification(
                  {
                    endpoint: sub.endpoint,
                    keys: { p256dh: sub.p256dh, auth: sub.auth },
                  },
                  pushPayload,
                ),
              ),
            );

            let anyDelivered = false;
            let lastError: string | undefined;

            for (let i = 0; i < results.length; i++) {
              const r = results[i];
              if (r.status === "fulfilled") {
                anyDelivered = true;
              } else {
                const statusCode = r.reason?.statusCode;
                if (statusCode === 410 || statusCode === 404) {
                  await supabase
                    .from("push_subscriptions")
                    .delete()
                    .eq("endpoint", subs[i].endpoint);
                } else {
                  lastError = r.reason?.message ?? String(r.reason);
                }
              }
            }

            if (!anyDelivered && lastError) {
              throw new Error(lastError);
            }
          });
        }
      }
    }

    return new Response("Reminders processed", { status: 200 });
  } catch (err) {
    console.error("[send-reminders] Fatal:", err);
    return new Response("Error", { status: 500 });
  }
});

// ── Helper: send + log with deduplication ────────────────────────────────────
async function sendWithLog(
  event: { id: string; user_id: string },
  channel: "email" | "web_push",
  fn: () => Promise<void>,
) {
  const { data: existing } = await supabase
    .from("reminder_notifications_log")
    .select("id")
    .eq("event_id", event.id)
    .eq("channel", channel)
    .eq("status", "sent")
    .limit(1)
    .maybeSingle();

  if (existing) return;

  let status: "sent" | "failed" = "failed";
  let errorMsg: string | undefined;

  try {
    await fn();
    status = "sent";
  } catch (e) {
    errorMsg = e instanceof Error ? e.message : String(e);
    console.error(`[send-reminders] ${channel} failed for event ${event.id}:`, errorMsg);
  }

  await supabase.from("reminder_notifications_log").insert({
    user_id: event.user_id,
    event_id: event.id,
    channel,
    status,
    error_msg: errorMsg ?? null,
  });
}

// ── Email via Resend ──────────────────────────────────────────────────────────
async function sendEmail(to: string, subject: string, body: string) {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  if (!apiKey) throw new Error("RESEND_API_KEY not set");

  const from = Deno.env.get("RESEND_FROM_EMAIL") ?? "StudyTraka <onboarding@resend.dev>";

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      text: body,
      html: `
        <div style="font-family:sans-serif;max-width:520px;margin:auto;padding:32px 24px;background:#fff;border-radius:12px;border:1px solid #e5e7eb">
          <h2 style="font-size:18px;color:#111;margin:0 0 12px">${subject}</h2>
          <p style="color:#555;line-height:1.7;white-space:pre-line;margin:0 0 20px">${body}</p>
          <a href="${Deno.env.get("NEXT_PUBLIC_APP_URL") ?? "#"}/dashboard/schedule"
             style="display:inline-block;background:#111;color:#fff;padding:10px 20px;border-radius:8px;text-decoration:none;font-size:13px;font-weight:600">
            View Schedule →
          </a>
          <p style="color:#aaa;font-size:11px;margin-top:24px">
            Manage reminders in Schedule → Agenda view · Sent by StudyTraka
          </p>
        </div>
      `,
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}
