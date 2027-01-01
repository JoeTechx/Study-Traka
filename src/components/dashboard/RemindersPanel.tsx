"use client";

import Link from "next/link";
import { format } from "date-fns";
import { Bell, ChevronRight } from "lucide-react";

interface UpcomingEvent {
  id: string;
  title: string;
  start_time: string;
  end_time: string;
  color: string;
  event_type: string;
  course?: { code: string } | null;
  reminder_minutes_before?: number | null;
  reminder_muted?: boolean;
}

export interface ReminderPreferences {
  email_enabled: boolean;
  web_push_enabled: boolean;
  default_minutes_before: number;
  email_override?: string | null;
}

interface RemindersPanelProps {
  upcomingEvents: UpcomingEvent[];
  reminderPrefs?: ReminderPreferences | null;
  userEmail?: string;
}

function getEventLabel(event: UpcomingEvent): string {
  const typeLabel =
    event.event_type === "exam"
      ? "Upcoming exam"
      : event.event_type === "class"
        ? "Upcoming class"
        : event.event_type === "study"
          ? "Study"
          : event.title;

  const timeStr = format(new Date(event.start_time), "h:mm a")
    .replace("AM", "A.M.")
    .replace("PM", "P.M.");

  return `${typeLabel} at ${timeStr}`;
}

export function RemindersPanel({
  upcomingEvents,
  reminderPrefs,
}: RemindersPanelProps) {
  const hasChannel = Boolean(
    reminderPrefs?.email_enabled || reminderPrefs?.web_push_enabled,
  );

  return (
    <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-5 pt-5 pb-1">
        <h3 className="text-[1.1rem] font-bold text-gray-900 tracking-tight">
          Reminders
        </h3>
      </div>

      {upcomingEvents.length > 0 ? (
        <ul className="pb-1">
          {upcomingEvents.map((event, index) => {
            const mins =
              event.reminder_minutes_before ??
              reminderPrefs?.default_minutes_before;
            const timingLabel = event.reminder_muted
              ? "Muted"
              : hasChannel && mins != null
                ? mins >= 60
                  ? `${Math.round((mins / 60) * 10) / 10}h before`
                  : `${mins}m before`
                : null;

            return (
              <li key={event.id}>
                {/* thin divider between rows */}
                {index > 0 && <div className="h-px bg-gray-100 mx-5" />}

                <Link
                  href="/dashboard/schedule"
                  className="flex flex-col justify-center gap-3 px-5 py-3.5 hover:bg-gray-50 transition-colors group"
                >
                  {/* Filled bell */}
                  <div className="flex items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2">
                      <Bell
                        className="w-[1.15rem] h-[1.15rem] text-indigo-500 shrink-0"
                        fill="currentColor"
                        strokeWidth={0}
                      />
                      <span className="text-[0.73rem] text-gray-800 font-medium leading-snug">
                        Upcoming event
                      </span>
                    </div>
                    {timingLabel && (
                      <span
                        className={`text-[0.62rem] font-semibold px-2 py-0.5 rounded-full ${
                          event.reminder_muted
                            ? "bg-gray-100 text-gray-400"
                            : "bg-indigo-50 text-indigo-600"
                        }`}
                      >
                        {timingLabel}
                      </span>
                    )}
                  </div>
                  {/* Label */}
                  <div className="flex items-center">
                    <p className="flex-1 text-[0.83rem] text-gray-800 font-medium leading-snug">
                      {getEventLabel(event)}
                    </p>

                    {/* Chevron */}
                    <ChevronRight
                      className="w-4 h-4 text-gray-400 group-hover:text-indigo-500 group-hover:translate-x-0.5 transition-all shrink-0"
                      strokeWidth={2.5}
                    />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="px-5 pb-7 pt-3 text-center">
          <Bell
            className="w-8 h-8 text-gray-200 mx-auto mb-2"
            fill="currentColor"
            strokeWidth={0}
          />
          <p className="text-[0.78rem] font-medium text-gray-400">
            No upcoming reminders
          </p>
          <p className="text-[0.7rem] text-gray-300 mt-0.5">
            Add events in Schedule to see them here
          </p>
        </div>
      )}
    </div>
  );
}
