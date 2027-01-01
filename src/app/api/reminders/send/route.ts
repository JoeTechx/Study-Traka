// app/api/reminders/send/route.ts

import { NextResponse } from "next/server";
import { Resend } from "resend";
import type { SupabaseClient } from "@supabase/supabase-js";

// ── Config ────────────────────────────────────────────────────────────────────
const CRON_SECRET = process.env.CRON_SECRET ?? "";
const VAPID_PUBLIC = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
const VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY ?? "";
const VAPID_EMAIL = process.env.VAPID_EMAIL ?? "mailto:you@example.com";
const FROM_EMAIL = process.env.FROM_EMAIL ?? "onboarding@resend.dev";

interface ReminderEvent {
  id: string;
  user_id: string;
  title: string;
  start_time: string;
  location: string | null;
  course?: { code?: string; title?: string } | null;
}

interface ReminderPrefRow {
  user_id: string;
  email_enabled: boolean;
  web_push_enabled: boolean;
  email_override: string | null;
  default_minutes_before: number;
}

interface EventOverrideRow {
  user_id: string;
  event_id: string;
  minutes_before: number;
  email_enabled: boolean | null;
  web_push_enabled: boolean | null;
}

interface PushSubscriptionRow {
  endpoint: string;
  p256dh: string;
  auth: string;
}

interface WebPushModule {
  setVapidDetails: (subject: string, publicKey: string, privateKey: string) => void;
  sendNotification: (
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
    payload: string,
  ) => Promise<unknown>;
}

// ── Auth guard ────────────────────────────────────────────────────────────────
function isAuthorized(req: Request): boolean {
  if (!CRON_SECRET) return false;
  const auth = req.headers.get("authorization");
  return auth === `Bearer ${CRON_SECRET}`;
}

export async function GET(req: Request) {
  return handleSendReminders(req);
}

export async function POST(req: Request) {
  return handleSendReminders(req);
}

// ── Main handler ──────────────────────────────────────────────────────────────
async function handleSendReminders(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      { error: "Supabase service credentials not configured" },
      { status: 500 },
    );
  }

  const { createClient } = await import("@supabase/supabase-js");
  const supabase = createClient(supabaseUrl, serviceRoleKey);

  let webpush: WebPushModule | null = null;
  if (VAPID_PUBLIC && VAPID_PRIVATE) {
    const imported = (await import("web-push")).default as WebPushModule;
    imported.setVapidDetails(VAPID_EMAIL, VAPID_PUBLIC, VAPID_PRIVATE);
    webpush = imported;
  }

  const now = new Date();
  // Look ahead up to 48 hours to support 1-day (1440m) and custom lead times
  const lookAhead = new Date(now.getTime() + 48 * 60 * 60 * 1000);
  const results = { sent: 0, failed: 0, skipped: 0 };

  try {
    // 1. Fetch upcoming events in the next 48 hours
    const { data: eventsData, error: eventsErr } = await supabase
      .from("schedule_events")
      .select("id, user_id, title, start_time, location, course:courses(code, title)")
      .gte("start_time", now.toISOString())
      .lte("start_time", lookAhead.toISOString());

    if (eventsErr) throw eventsErr;
    const events = (eventsData ?? []) as unknown as ReminderEvent[];
    if (!events.length) {
      return NextResponse.json({ ok: true, ...results, message: "No upcoming events" });
    }

    const userIds = Array.from(new Set(events.map((e) => e.user_id)));
    const eventIds = events.map((e) => e.id);

    // 2. Fetch preferences and per-event overrides in parallel
    const [prefsRes, overridesRes] = await Promise.all([
      supabase
        .from("reminder_preferences")
        .select("*")
        .in("user_id", userIds),
      supabase
        .from("event_reminder_overrides")
        .select("*")
        .in("event_id", eventIds),
    ]);

    if (prefsRes.error) throw prefsRes.error;
    if (overridesRes.error) throw overridesRes.error;

    const prefMap = new Map<string, ReminderPrefRow>(
      ((prefsRes.data ?? []) as ReminderPrefRow[]).map((p) => [p.user_id, p]),
    );
    const overrideMap = new Map<string, EventOverrideRow>(
      ((overridesRes.data ?? []) as EventOverrideRow[]).map((o) => [
        `${o.user_id}:${o.event_id}`,
        o,
      ]),
    );

    const userEmailCache = new Map<string, string | null>();

    for (const event of events) {
      const pref = prefMap.get(event.user_id);
      const override = overrideMap.get(`${event.user_id}:${event.id}`);
      if (!pref && !override) continue;

      const minutesBefore =
        override?.minutes_before ?? pref?.default_minutes_before ?? 30;
      const startMs = new Date(event.start_time).getTime();
      const reminderMs = startMs - minutesBefore * 60 * 1000;

      // Fire if we have reached the reminder time (30s early tolerance) and event hasn't started
      if (now.getTime() < reminderMs - 30 * 1000 || now.getTime() > startMs) {
        continue;
      }

      const emailOn = override?.email_enabled ?? pref?.email_enabled ?? false;
      const pushOn = override?.web_push_enabled ?? pref?.web_push_enabled ?? false;

      const channels: Array<"email" | "web_push"> = [];
      if (emailOn) channels.push("email");
      if (pushOn) channels.push("web_push");
      if (!channels.length) continue;

      let userEmail: string | null = pref?.email_override ?? null;
      if (emailOn && !userEmail) {
        if (!userEmailCache.has(event.user_id)) {
          const { data: userData } = await supabase.auth.admin.getUserById(
            event.user_id,
          );
          userEmailCache.set(event.user_id, userData?.user?.email ?? null);
        }
        userEmail = userEmailCache.get(event.user_id) ?? null;
      }

      for (const channel of channels) {
        // Check if already successfully sent (dedup)
        const { data: existing } = await supabase
          .from("reminder_notifications_log")
          .select("id")
          .eq("user_id", event.user_id)
          .eq("event_id", event.id)
          .eq("channel", channel)
          .eq("status", "sent")
          .limit(1)
          .maybeSingle();

        if (existing) {
          results.skipped++;
          continue;
        }

        let success = false;
        let errorMsg: string | undefined;

        try {
          if (channel === "email") {
            if (!userEmail) {
              results.skipped++;
              continue;
            }
            await sendEmail({ event, userEmail, minutesBefore });
            success = true;
          } else if (channel === "web_push") {
            if (!webpush) {
              throw new Error("VAPID keys are not configured");
            }
            const delivered = await sendPush({
              webpush,
              supabase,
              userId: event.user_id,
              event,
              minutesBefore,
            });
            if (!delivered) {
              results.skipped++;
              continue;
            }
            success = true;
          }
        } catch (err: unknown) {
          errorMsg = err instanceof Error ? err.message : String(err);
          console.error(
            `Failed to send ${channel} for event ${event.id}:`,
            errorMsg,
          );
        }

        await supabase.from("reminder_notifications_log").insert({
          user_id: event.user_id,
          event_id: event.id,
          channel,
          status: success ? "sent" : "failed",
          error_msg: errorMsg ?? null,
        });

        if (success) {
          results.sent++;
        } else {
          results.failed++;
        }
      }
    }

    return NextResponse.json({ ok: true, ...results });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("Reminder cron error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// ── Email sender ──────────────────────────────────────────────────────────────
async function sendEmail({
  event,
  userEmail,
  minutesBefore,
}: {
  event: ReminderEvent;
  userEmail: string;
  minutesBefore: number;
}) {
  const startTime = new Date(event.start_time);
  const timeStr = startTime.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  const dateStr = startTime.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const label =
    minutesBefore >= 60
      ? `${Math.round((minutesBefore / 60) * 10) / 10} hour${minutesBefore / 60 > 1 ? "s" : ""}`
      : `${minutesBefore} minute${minutesBefore > 1 ? "s" : ""}`;

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured");
  }
  const resend = new Resend(apiKey);

  const { error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: userEmail,
    subject: `⏰ Reminder: ${event.title} in ${label}`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;">
        <div style="background:#6366f1;border-radius:12px;padding:20px;color:white;margin-bottom:20px;">
          <p style="margin:0;font-size:13px;opacity:0.85;">Starting in ${label}</p>
          <h2 style="margin:8px 0 0;font-size:22px;">${event.title}</h2>
        </div>
        <div style="background:#f9fafb;border-radius:12px;padding:16px;font-size:14px;color:#374151;">
          <p style="margin:0 0 8px;">📅 <strong>${dateStr}</strong></p>
          <p style="margin:0 0 8px;">🕐 <strong>${timeStr}</strong></p>
          ${event.course?.code ? `<p style="margin:0 0 8px;">📚 <strong>${event.course.code}</strong>${event.course.title ? ` — ${event.course.title}` : ""}</p>` : ""}
          ${event.location ? `<p style="margin:0;">📍 <strong>${event.location}</strong></p>` : ""}
        </div>
        <p style="font-size:11px;color:#9ca3af;margin-top:20px;text-align:center;">
          You're receiving this because you enabled email reminders.
          <a href="${process.env.NEXT_PUBLIC_APP_URL ?? ""}/dashboard/schedule" style="color:#6366f1;">Manage reminders</a>
        </p>
      </div>
    `,
  });

  if (error) {
    throw new Error(error.message);
  }
}

// ── Push sender ───────────────────────────────────────────────────────────────
async function sendPush({
  webpush,
  supabase,
  userId,
  event,
  minutesBefore,
}: {
  webpush: WebPushModule;
  supabase: SupabaseClient;
  userId: string;
  event: ReminderEvent;
  minutesBefore: number;
}): Promise<boolean> {
  const { data: subs } = await supabase
    .from("push_subscriptions")
    .select("endpoint, p256dh, auth")
    .eq("user_id", userId);

  const subscriptions = (subs ?? []) as PushSubscriptionRow[];
  if (!subscriptions.length) return false;

  const label =
    minutesBefore >= 60
      ? `${Math.round((minutesBefore / 60) * 10) / 10}h`
      : `${minutesBefore}m`;

  const payload = JSON.stringify({
    title: `⏰ ${event.title}`,
    body: `Starting in ${label}${event.location ? ` · ${event.location}` : ""}`,
    url: "/dashboard/schedule",
    tag: `event-${event.id}`,
  });

  const sendResults = await Promise.allSettled(
    subscriptions.map((sub) =>
      webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        payload,
      ),
    ),
  );

  let anyDelivered = false;
  let lastError: string | undefined;

  for (let i = 0; i < sendResults.length; i++) {
    const result = sendResults[i];
    if (result.status === "fulfilled") {
      anyDelivered = true;
    } else {
      const err = result.reason as { statusCode?: number; message?: string } | null;
      if (err?.statusCode === 410 || err?.statusCode === 404) {
        await supabase
          .from("push_subscriptions")
          .delete()
          .eq("endpoint", subscriptions[i].endpoint);
      } else {
        lastError = err?.message ?? String(result.reason);
      }
    }
  }

  if (!anyDelivered && lastError) {
    throw new Error(lastError);
  }

  return anyDelivered;
}
