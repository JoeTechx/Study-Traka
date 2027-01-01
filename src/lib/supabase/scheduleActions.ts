"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type { ScheduleEvent, CreateScheduleEventInput } from "@/types/schedule";

export async function getScheduleEvents(): Promise<ScheduleEvent[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data, error } = await supabase
    .from("schedule_events")
    .select(`*, course:courses(id, code, title)`)
    .eq("user_id", user.id)
    .order("start_time", { ascending: true });

  if (error) {
    console.error("Error fetching schedule events:", error);
    return [];
  }

  return data || [];
}

export async function createScheduleEvent(
  input: CreateScheduleEventInput,
): Promise<{ success: boolean; error?: string; data?: ScheduleEvent }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { success: false, error: "Unauthorized" };

  const {
    title,
    event_type,
    course_id,
    start_time,
    end_time,
    color,
    confirmed,
    description,
    location,
  } = input;

  const { data, error } = await supabase
    .from("schedule_events")
    .insert({
      user_id: user.id,
      title,
      event_type,
      course_id,
      start_time,
      end_time,
      color,
      confirmed: confirmed ?? false,
      description: description ?? null,
      location: location ?? null,
    })
    .select(`*, course:courses(id, code, title)`)
    .single();

  if (error) {
    console.error("Error creating schedule event:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/schedule");
  return { success: true, data };
}

export async function updateScheduleEvent(
  id: string,
  input: Partial<CreateScheduleEventInput>,
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { success: false, error: "Unauthorized" };

  const updateFields: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (input.title !== undefined) updateFields.title = input.title;
  if (input.event_type !== undefined) updateFields.event_type = input.event_type;
  if (input.course_id !== undefined) updateFields.course_id = input.course_id;
  if (input.start_time !== undefined) updateFields.start_time = input.start_time;
  if (input.end_time !== undefined) updateFields.end_time = input.end_time;
  if (input.color !== undefined) updateFields.color = input.color;
  if (input.confirmed !== undefined) updateFields.confirmed = input.confirmed;
  if (input.description !== undefined) updateFields.description = input.description;
  if (input.location !== undefined) updateFields.location = input.location;

  const { error } = await supabase
    .from("schedule_events")
    .update(updateFields)
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    console.error("Error updating schedule event:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/schedule");
  return { success: true };
}

export async function toggleEventConfirmed(
  id: string,
  confirmed: boolean,
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { success: false, error: "Unauthorized" };

  const { error } = await supabase
    .from("schedule_events")
    .update({ confirmed, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { success: false, error: error.message };

  revalidatePath("/dashboard/schedule");
  return { success: true };
}

export async function deleteScheduleEvent(
  id: string,
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { success: false, error: "Unauthorized" };

  const { error } = await supabase
    .from("schedule_events")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    console.error("Error deleting schedule event:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/schedule");
  return { success: true };
}
