import { describe, expect, it } from "vitest";
import {
  combineISTDateTimeToISO,
  daysRemainingIST,
  formatISTDate,
  formatISTTime,
  get2027Months,
  getMonthDaysIST,
  getTodayIST,
  getWeekDatesIST,
} from "./datetime";

describe("Asia/Kolkata datetime utilities", () => {
  it("handles UTC midnight boundary into IST date accurately", () => {
    // 2027-03-15T18:45:00Z is 2027-03-16 00:15:00 IST
    const utcInstant = new Date("2027-03-15T18:45:00.000Z");
    expect(getTodayIST(utcInstant)).toBe("2027-03-16");
  });

  it("handles just before IST midnight accurately", () => {
    // 2027-03-15T18:29:00Z is 2027-03-15 23:59:00 IST
    const utcInstant = new Date("2027-03-15T18:29:00.000Z");
    expect(getTodayIST(utcInstant)).toBe("2027-03-15");
  });

  it("calculates countdown days accurately in IST across midnight boundaries", () => {
    const ref = new Date("2027-01-01T19:00:00.000Z"); // 2027-01-02 00:30 IST
    expect(daysRemainingIST("2027-01-05", ref)).toBe(3);
    expect(daysRemainingIST("2027-01-02", ref)).toBe(0);
    expect(daysRemainingIST("2027-01-01", ref)).toBe(-1);
  });

  it("combines IST date and time into exact UTC ISO timestamp and formats back", () => {
    const iso = combineISTDateTimeToISO("2027-05-10", "09:30");
    expect(iso).toBe("2027-05-10T04:00:00.000Z");
    expect(formatISTTime(iso)).toBe("09:30 AM");
    expect(formatISTDate("2027-05-10", "d MMM yyyy")).toBe("10 May 2027");
  });

  it("generates all 12 months of 2027 and accurate month/week day grids", () => {
    const months = get2027Months();
    expect(months).toHaveLength(12);
    expect(months[0].yearMonth).toBe("2027-01");
    expect(months[11].yearMonth).toBe("2027-12");

    // 2027 is not a leap year => February has 28 days
    expect(getMonthDaysIST("2027-02")).toHaveLength(28);
    expect(getWeekDatesIST("2027-01-01")).toHaveLength(7);
  });
});
