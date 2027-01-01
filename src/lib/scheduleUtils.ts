import { format } from "date-fns";

export type WeekStartsOnDay = 0 | 1 | 6;

export function weekStartToDayIndex(weekStart?: string): WeekStartsOnDay {
  if (weekStart === "sunday") return 0;
  if (weekStart === "saturday") return 6;
  return 1;
}

export function formatHourLabel(hour: number, timeFormat?: string): string {
  if (timeFormat === "24h") {
    return `${String(hour).padStart(2, "0")}:00`;
  }
  if (hour === 0) return "12am";
  if (hour === 12) return "12pm";
  return hour < 12 ? `${hour}am` : `${hour - 12}pm`;
}

export function formatEventTime(date: Date, timeFormat?: string): string {
  if (timeFormat === "24h") {
    return format(date, "HH:mm");
  }
  return format(date, "h:mma").toLowerCase();
}

export function formatDateByPref(date: Date, dateFormat?: string): string {
  if (dateFormat === "DD/MM/YYYY") return format(date, "dd/MM/yyyy");
  if (dateFormat === "MM/DD/YYYY") return format(date, "MM/dd/yyyy");
  if (dateFormat === "YYYY-MM-DD") return format(date, "yyyy-MM-dd");
  return format(date, "MMMM d, yyyy");
}
