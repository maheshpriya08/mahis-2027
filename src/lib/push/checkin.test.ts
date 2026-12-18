import { describe, expect, it } from "vitest";
import {
  formatActivitySummaryBody,
  formatMinutes12h,
  getActivityCheckinSlotsMinutes,
  getDueActivityCheckinSlot,
} from "./checkin";

describe("Daily activity check-in IST schedule", () => {
  it("computes exact 3-hour slots between 05:30 and 22:30 IST", () => {
    const slots = getActivityCheckinSlotsMinutes("05:30:00", "22:30:00", 3);
    expect(slots.map(formatMinutes12h)).toEqual([
      "5:30 AM",
      "8:30 AM",
      "11:30 AM",
      "2:30 PM",
      "5:30 PM",
      "8:30 PM",
    ]);
  });

  it("matches 05:30 IST (00:00 UTC) and skips outside active window", () => {
    // 2027-02-01 05:32 IST == 2027-02-01 00:02 UTC
    const morning = new Date("2027-02-01T00:02:00.000Z");
    expect(getDueActivityCheckinSlot(morning, "05:30:00", "22:30:00", 3)).toBe(
      "2027-02-01T05:30"
    );

    // 2027-02-01 02:30 IST == 2027-01-31 21:00 UTC (outside 05:30-22:30 IST)
    const night = new Date("2027-01-31T21:00:00.000Z");
    expect(getDueActivityCheckinSlot(night, "05:30:00", "22:30:00", 3)).toBeNull();
  });

  it("formats concise activity status summary", () => {
    expect(
      formatActivitySummaryBody({
        tasksDone: 3,
        tasksTotal: 5,
        habitsDone: 2,
        habitsTotal: 4,
        steps: 4200,
        waterMl: 1500,
      })
    ).toBe("Tasks: 3/5 done (2 left) • Habits: 2/4 • Steps: 4,200 • Water: 1500 ml");
  });
});
