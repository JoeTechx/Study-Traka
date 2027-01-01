import { NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";

const CONFIRM_PHRASE = "delete my account";

export async function DELETE(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as {
      confirmation?: string;
    } | null;

    if (body?.confirmation !== CONFIRM_PHRASE) {
      return NextResponse.json(
        { error: "Invalid confirmation phrase" },
        { status: 400 },
      );
    }

    const supabase = await createServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: "Account deletion is not configured on this server" },
        { status: 501 },
      );
    }

    const admin = createAdminClient(supabaseUrl, serviceRoleKey);

    // Clean up user avatar files if any exist
    const { data: avatarFiles } = await admin.storage
      .from("avatars")
      .list(user.id);
    if (avatarFiles?.length) {
      await admin.storage
        .from("avatars")
        .remove(avatarFiles.map((f) => `${user.id}/${f.name}`));
    }

    // Delete user-owned rows across tables before deleting auth user
    const userTables = [
      "reminder_notifications_log",
      "push_subscriptions",
      "event_reminder_overrides",
      "reminder_preferences",
      "schedule_events",
      "reading_list",
      "courses",
      "countdowns",
      "schedule_preferences",
      "appearance_preferences",
      "notification_extras",
    ];

    for (const table of userTables) {
      const { error: delTableErr } = await admin
        .from(table)
        .delete()
        .eq("user_id", user.id);
      if (delTableErr) {
        console.warn(`Cleanup warning for ${table}:`, delTableErr.message);
      }
    }

    const { error: deleteUserErr } = await admin.auth.admin.deleteUser(user.id);
    if (deleteUserErr) {
      return NextResponse.json(
        { error: deleteUserErr.message },
        { status: 500 },
      );
    }

    await supabase.auth.signOut();

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete account";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
