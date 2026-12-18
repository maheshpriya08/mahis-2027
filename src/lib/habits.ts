import { addDays, format } from "date-fns";
import { parseISTDate } from "@/lib/datetime";
import type { HabitLog } from "@/types/database";

export interface HabitStats {
  currentStreak: number;
  longestStreak: number;
  completionRate: number;
  completedCount: number;
}

/**
 * Computes current streak (ending today or yesterday in IST), longest streak,
 * and completion percentage over a date window.
 */
export function computeHabitStats(
  logs: Pick<HabitLog, "log_date" | "completed">[],
  todayIST: string,
  windowDays: number = 30
): HabitStats {
  const completedDates = new Set(
    logs.filter((l) => l.completed).map((l) => l.log_date)
  );

  if (completedDates.size === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      completionRate: 0,
      completedCount: 0,
    };
  }

  // Current streak: check today; if not done today, allow streak active as of yesterday
  let currentStreak = 0;
  let cursor = parseISTDate(todayIST);
  if (!completedDates.has(todayIST)) {
    cursor = addDays(cursor, -1);
  }
  while (completedDates.has(format(cursor, "yyyy-MM-dd"))) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  // Longest streak across all sorted completed dates
  const sorted = Array.from(completedDates).sort();
  let longestStreak = 0;
  let run = 0;
  let prevDate: string | null = null;

  for (const dateStr of sorted) {
    if (!prevDate) {
      run = 1;
    } else {
      const expectedNext = format(addDays(parseISTDate(prevDate), 1), "yyyy-MM-dd");
      run = dateStr === expectedNext ? run + 1 : 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevDate = dateStr;
  }

  // Completion percentage over trailing windowDays ending at todayIST
  let windowCompleted = 0;
  const startCursor = addDays(parseISTDate(todayIST), -(windowDays - 1));
  for (let i = 0; i < windowDays; i += 1) {
    const key = format(addDays(startCursor, i), "yyyy-MM-dd");
    if (completedDates.has(key)) windowCompleted += 1;
  }

  const completionRate =
    windowDays > 0 ? Math.round((windowCompleted / windowDays) * 100) : 0;

  return {
    currentStreak,
    longestStreak,
    completionRate,
    completedCount: completedDates.size,
  };
}
