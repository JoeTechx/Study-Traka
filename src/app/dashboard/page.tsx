import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { getReadingList } from "@/lib/supabase/readingListActions";
import { getCourses } from "@/lib/supabase/courseActions";
import {
  getUpcomingEvents,
  getReminderPreferences,
} from "@/lib/supabase/reminderActions";
import { DashboardContent } from "@/components/dashboard/DashboardContent";
import { StarredPanel } from "@/components/dashboard/StarredPanel";
import { RemindersPanel } from "@/components/dashboard/RemindersPanel";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard | StudyTraka",
  description:
    "View your study dashboard, upcoming classes and exam schedules.",
  openGraph: {
    title: "Dashboard | StudyTraka",
    description:
      "View your study dashboard, upcoming classes and exam schedules.",
  },
  twitter: {
    title: "Dashboard | StudyTraka",
    description:
      "View your study dashboard, upcoming classes and exam schedules.",
  },
};


export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Fetch everything in parallel
  const [readingList, courses, upcomingEvents, reminderPrefs] =
    await Promise.all([
      getReadingList(),
      getCourses(),
      getUpcomingEvents(),
      getReminderPreferences(),
    ]);

  return (
    <div className="flex flex-col xl:flex-row w-full">
      {/* Left: Reading list table */}
      <div className="flex-1 min-w-0">
        <DashboardContent readingList={readingList} courses={courses} />
      </div>

      {/* Right: Reminders + Starred */}
      <div className="w-full xl:w-80 shrink-0 px-4 sm:px-6 lg:px-8 xl:pl-0 xl:pr-6 pb-8 xl:pt-8 flex flex-col gap-5">
        <RemindersPanel
          upcomingEvents={upcomingEvents}
          reminderPrefs={reminderPrefs}
          userEmail={user.email ?? ""}
        />
        <StarredPanel items={readingList} />
      </div>
    </div>
  );
}
