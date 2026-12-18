import { getTodayIST, nowIST } from "@/lib/datetime";

function parseTimeToMinutes(timeStr: string): number {
  const [hh, mm] = timeStr.split(":").map(Number);
  return (hh || 0) * 60 + (mm || 0);
}

export function formatMinutes12h(totalMinutes: number): string {
  const hh24 = Math.floor(totalMinutes / 60) % 24;
  const mm = totalMinutes % 60;
  const suffix = hh24 >= 12 ? "PM" : "AM";
  const hh12 = hh24 % 12 === 0 ? 12 : hh24 % 12;
  return `${hh12}:${String(mm).padStart(2, "0")} ${suffix}`;
}

/**
 * Generates all IST slot minutes between startTime and endTime inclusive at intervalHours steps.
 */
export function getActivityCheckinSlotsMinutes(
  startTime: string,
  endTime: string,
  intervalHours: number
): number[] {
  const start = parseTimeToMinutes(startTime);
  const end = parseTimeToMinutes(endTime);
  const step = Math.max(1, intervalHours) * 60;
  if (end < start) return [];

  const slots: number[] = [];
  for (let m = start; m <= end; m += step) {
    slots.push(m);
  }
  return slots;
}

/**
 * Returns a unique IST slot key (e.g., "2027-01-05T08:30") if `referenceDate` falls
 * within [slot, slot + graceMinutes] in Asia/Kolkata; otherwise returns null.
 */
export function getDueActivityCheckinSlot(
  referenceDate: Date,
  startTime: string,
  endTime: string,
  intervalHours: number,
  graceMinutes: number = 10
): string | null {
  const ist = nowIST(referenceDate);
  const todayIST = getTodayIST(referenceDate);
  const currentMinutes = ist.getHours() * 60 + ist.getMinutes();

  const slots = getActivityCheckinSlotsMinutes(startTime, endTime, intervalHours);
  for (const slotMin of slots) {
    if (currentMinutes >= slotMin && currentMinutes <= slotMin + graceMinutes) {
      const hh = String(Math.floor(slotMin / 60)).padStart(2, "0");
      const mm = String(slotMin % 60).padStart(2, "0");
      return `${todayIST}T${hh}:${mm}`;
    }
  }
  return null;
}

export function formatActivitySummaryBody(stats: {
  tasksDone: number;
  tasksTotal: number;
  habitsDone: number;
  habitsTotal: number;
  steps?: number;
  waterMl?: number;
}): string {
  const parts: string[] = [];

  if (stats.tasksTotal > 0) {
    const remaining = Math.max(0, stats.tasksTotal - stats.tasksDone);
    parts.push(`Tasks: ${stats.tasksDone}/${stats.tasksTotal} done (${remaining} left)`);
  } else {
    parts.push("Tasks: 0 planned today");
  }

  if (stats.habitsTotal > 0) {
    parts.push(`Habits: ${stats.habitsDone}/${stats.habitsTotal}`);
  }

  if (typeof stats.steps === "number" && stats.steps > 0) {
    parts.push(`Steps: ${stats.steps.toLocaleString("en-IN")}`);
  }

  if (typeof stats.waterMl === "number" && stats.waterMl > 0) {
    parts.push(`Water: ${stats.waterMl} ml`);
  }

  return parts.join(" • ");
}
