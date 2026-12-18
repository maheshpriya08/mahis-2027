import { TZDate } from "@date-fns/tz";
import {
  addDays,
  differenceInCalendarDays,
  endOfMonth,
  endOfWeek,
  format,
  isValid,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";

export const IST_TIMEZONE = "Asia/Kolkata";
export const PLANNER_YEAR = 2027;
export const PLANNER_START_DATE = "2027-01-01";
export const PLANNER_END_DATE = "2027-12-31";

/**
 * Returns the current instant represented in Asia/Kolkata timezone.
 */
export function nowIST(referenceDate: Date = new Date()): TZDate {
  return new TZDate(referenceDate, IST_TIMEZONE);
}

/**
 * Returns today's date string (YYYY-MM-DD) in Asia/Kolkata.
 */
export function getTodayIST(referenceDate: Date = new Date()): string {
  return format(nowIST(referenceDate), "yyyy-MM-dd");
}

/**
 * Returns current year-month string (YYYY-MM) in Asia/Kolkata.
 */
export function getCurrentYearMonthIST(referenceDate: Date = new Date()): string {
  return format(nowIST(referenceDate), "yyyy-MM");
}

/**
 * Parses a YYYY-MM-DD date-only string safely into a TZDate pinned to Asia/Kolkata noon
 * to avoid any midnight DST/offset boundary issues during calendar arithmetic.
 */
export function parseISTDate(dateStr: string): TZDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    const parsed = parseISO(dateStr);
    if (!isValid(parsed)) {
      throw new Error(`Invalid date string: ${dateStr}`);
    }
    return new TZDate(parsed, IST_TIMEZONE);
  }
  const [, y, m, d] = match;
  return new TZDate(Number(y), Number(m) - 1, Number(d), 12, 0, 0, IST_TIMEZONE);
}

/**
 * Formats a YYYY-MM-DD date-only string or Date in Asia/Kolkata.
 */
export function formatISTDate(
  value: string | Date,
  pattern: string = "EEE, d MMM yyyy"
): string {
  const d = typeof value === "string" ? parseISTDate(value) : nowIST(value);
  return format(d, pattern);
}

/**
 * Formats an ISO timestamp in Asia/Kolkata (e.g., "09:30 AM").
 */
export function formatISTTime(isoOrDate: string | Date, pattern: string = "hh:mm a"): string {
  const d = typeof isoOrDate === "string" ? new TZDate(parseISO(isoOrDate), IST_TIMEZONE) : nowIST(isoOrDate);
  return format(d, pattern);
}

/**
 * Combines a YYYY-MM-DD date and HH:mm time in Asia/Kolkata into an ISO-8601 UTC string for TIMESTAMPTZ storage.
 */
export function combineISTDateTimeToISO(dateStr: string, timeStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = timeStr.split(":").map(Number);
  const tzDate = new TZDate(y, m - 1, d, hh || 0, mm || 0, 0, IST_TIMEZONE);
  return new Date(tzDate.getTime()).toISOString();
}

/**
 * Calculates remaining calendar days in Asia/Kolkata from reference date to target YYYY-MM-DD.
 * Positive = upcoming days, 0 = today, Negative = days elapsed since target.
 */
export function daysRemainingIST(
  targetDateStr: string,
  referenceDate: Date = new Date()
): number {
  const today = parseISTDate(getTodayIST(referenceDate));
  const target = parseISTDate(targetDateStr);
  return differenceInCalendarDays(target, today);
}

/**
 * Returns greeting suitable for current Asia/Kolkata hour.
 */
export function getGreetingIST(referenceDate: Date = new Date()): string {
  const hour = nowIST(referenceDate).getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/**
 * Generates all 7 YYYY-MM-DD strings for the week containing dateStr (Monday–Sunday).
 */
export function getWeekDatesIST(dateStr: string): string[] {
  const anchor = parseISTDate(dateStr);
  const start = startOfWeek(anchor, { weekStartsOn: 1 });
  const end = endOfWeek(anchor, { weekStartsOn: 1 });
  const result: string[] = [];
  let cursor = start;
  while (cursor <= end) {
    result.push(format(cursor, "yyyy-MM-dd"));
    cursor = addDays(cursor, 1);
  }
  return result;
}

/**
 * Generates calendar grid dates (Monday–Sunday padded) for a YYYY-MM month.
 */
export function getMonthGridDatesIST(yearMonth: string): string[] {
  const [y, m] = yearMonth.split("-").map(Number);
  const first = startOfMonth(new TZDate(y, m - 1, 1, 12, 0, 0, IST_TIMEZONE));
  const last = endOfMonth(first);
  const gridStart = startOfWeek(first, { weekStartsOn: 1 });
  const gridEnd = endOfWeek(last, { weekStartsOn: 1 });
  const dates: string[] = [];
  let cursor = gridStart;
  while (cursor <= gridEnd) {
    dates.push(format(cursor, "yyyy-MM-dd"));
    cursor = addDays(cursor, 1);
  }
  return dates;
}

/**
 * Generates all YYYY-MM-DD dates inside a given YYYY-MM month.
 */
export function getMonthDaysIST(yearMonth: string): string[] {
  const [y, m] = yearMonth.split("-").map(Number);
  const first = startOfMonth(new TZDate(y, m - 1, 1, 12, 0, 0, IST_TIMEZONE));
  const last = endOfMonth(first);
  const dates: string[] = [];
  let cursor = first;
  while (cursor <= last) {
    dates.push(format(cursor, "yyyy-MM-dd"));
    cursor = addDays(cursor, 1);
  }
  return dates;
}

/**
 * Returns the 12 months of 2027 ("2027-01" .. "2027-12") with labels.
 */
export function get2027Months(): { yearMonth: string; label: string; shortLabel: string }[] {
  return Array.from({ length: 12 }, (_, idx) => {
    const monthNum = String(idx + 1).padStart(2, "0");
    const yearMonth = `2027-${monthNum}`;
    const d = new TZDate(2027, idx, 1, 12, 0, 0, IST_TIMEZONE);
    return {
      yearMonth,
      label: format(d, "MMMM 2027"),
      shortLabel: format(d, "MMM"),
    };
  });
}

/**
 * Formats HH:mm:ss or HH:mm into a clean 12-hour IST label.
 */
export function formatTimeSlot(timeStr: string): string {
  const [hh, mm] = timeStr.split(":").map(Number);
  const d = new TZDate(2027, 0, 1, hh || 0, mm || 0, 0, IST_TIMEZONE);
  return format(d, "h:mm a");
}
