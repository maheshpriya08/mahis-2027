import { describe, expect, it } from "vitest";
import { computeHabitStats } from "./habits";

describe("computeHabitStats", () => {
  it("computes current streak, longest streak, and completion rate accurately", () => {
    const logs = [
      { log_date: "2027-03-01", completed: true },
      { log_date: "2027-03-02", completed: true },
      { log_date: "2027-03-03", completed: true },
      { log_date: "2027-03-04", completed: true },
      { log_date: "2027-03-06", completed: true },
      { log_date: "2027-03-07", completed: true },
    ];

    const stats = computeHabitStats(logs, "2027-03-07", 7);
    expect(stats.currentStreak).toBe(2);
    expect(stats.longestStreak).toBe(4);
    expect(stats.completedCount).toBe(6);
    expect(stats.completionRate).toBe(Math.round((6 / 7) * 100));
  });

  it("preserves streak from yesterday if today is not yet logged", () => {
    const logs = [
      { log_date: "2027-04-08", completed: true },
      { log_date: "2027-04-09", completed: true },
    ];
    const stats = computeHabitStats(logs, "2027-04-10", 10);
    expect(stats.currentStreak).toBe(2);
  });

  it("returns zeroes when no completed logs exist", () => {
    const stats = computeHabitStats([], "2027-01-01", 30);
    expect(stats).toEqual({
      currentStreak: 0,
      longestStreak: 0,
      completionRate: 0,
      completedCount: 0,
    });
  });
});
