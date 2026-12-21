import { expect, test } from "vitest";
import { isQuietTime, nextAllowedTime, readTimeOfDay } from "@sharadox/reminder-web-library/quiet-time";
import type { QuietTime } from "@sharadox/reminder-web-library/quiet-time/type";

// Luis Pires Decor's: nothing from 21:00 to 09:00 in Lisbon, nor on Sundays.
const LISBON: QuietTime = { timeZone: "Europe/Lisbon", quietHours: ["21:00", "09:00"], quietWeekdays: ["sunday"] };

const next = (iso: string, quietTime: QuietTime = LISBON) => nextAllowedTime(new Date(iso), quietTime).toISOString();

test("reads a time of day as minutes since midnight", () => {
  expect(readTimeOfDay("00:00")).toBe(0);
  expect(readTimeOfDay("21:30")).toBe(1290);
  expect(() => readTimeOfDay("25:00")).toThrow(RangeError);
  expect(() => readTimeOfDay("noon")).toThrow(RangeError);
});

test("quiet hours that run over midnight, and quiet weekdays", () => {
  expect(isQuietTime(new Date("2027-01-04T08:59:00Z"), LISBON)).toBe(true); // Monday 08:59
  expect(isQuietTime(new Date("2027-01-04T09:00:00Z"), LISBON)).toBe(false); // Monday 09:00
  expect(isQuietTime(new Date("2027-01-04T20:59:00Z"), LISBON)).toBe(false); // Monday 20:59
  expect(isQuietTime(new Date("2027-01-04T21:00:00Z"), LISBON)).toBe(true); // Monday 21:00
  expect(isQuietTime(new Date("2027-01-03T12:00:00Z"), LISBON)).toBe(true); // Sunday noon
});

test("quiet hours within one day, and none at all", () => {
  const lunch: QuietTime = { timeZone: "Europe/Lisbon", quietHours: ["12:00", "14:00"] };
  expect(isQuietTime(new Date("2027-01-04T11:59:00Z"), lunch)).toBe(false);
  expect(isQuietTime(new Date("2027-01-04T12:00:00Z"), lunch)).toBe(true);
  expect(isQuietTime(new Date("2027-01-04T14:00:00Z"), lunch)).toBe(false);
  expect(next("2027-01-04T13:00:00Z", lunch)).toBe("2027-01-04T14:00:00.000Z");
  const never: QuietTime = { timeZone: "Europe/Lisbon", quietHours: ["00:00", "00:00"] };
  expect(isQuietTime(new Date("2027-01-03T03:00:00Z"), never)).toBe(false);
});

test("an allowed time stays as it is", () => {
  expect(next("2027-01-04T10:15:00Z")).toBe("2027-01-04T10:15:00.000Z");
});

test("a time in the evening's quiet hours waits for the next morning", () => {
  expect(next("2027-01-04T22:00:00Z")).toBe("2027-01-05T09:00:00.000Z"); // Monday night → Tuesday 09:00
  expect(next("2027-01-05T03:00:00Z")).toBe("2027-01-05T09:00:00.000Z"); // Tuesday 03:00 → Tuesday 09:00
});

test("Saturday night and Sunday wait for Monday morning", () => {
  expect(next("2027-01-02T21:30:00Z")).toBe("2027-01-04T09:00:00.000Z");
  expect(next("2027-01-03T12:00:00Z")).toBe("2027-01-04T09:00:00.000Z");
});

test("a quiet weekday ends at midnight when the next morning isn't quiet", () => {
  const sundays: QuietTime = { timeZone: "Europe/Lisbon", quietHours: ["12:00", "14:00"], quietWeekdays: ["sunday"] };
  expect(next("2027-01-03T15:00:00Z", sundays)).toBe("2027-01-04T00:00:00.000Z");
});

test("Lisbon's summer time: the morning is 09:00 there, 08:00 UTC", () => {
  expect(next("2027-07-05T21:00:00Z")).toBe("2027-07-06T08:00:00.000Z"); // 22:00 in Lisbon
});

test("the night the clocks go forward and the night they go back", () => {
  // Saturday 2026-03-28 22:00 (winter) → Monday 2026-03-30 09:00 (summer, 08:00 UTC).
  expect(next("2026-03-28T22:00:00Z")).toBe("2026-03-30T08:00:00.000Z");
  // Monday 2026-10-26 01:00 Lisbon (winter, after the change) → 09:00 the same day.
  expect(next("2026-10-26T01:00:00Z")).toBe("2026-10-26T09:00:00.000Z");
  // Friday 2026-10-23 23:30 Lisbon (summer) → Saturday 09:00, still summer.
  expect(next("2026-10-23T22:30:00Z")).toBe("2026-10-24T08:00:00.000Z");
});

test("refuses a week with no allowed day", () => {
  const every: QuietTime = {
    timeZone: "Europe/Lisbon",
    quietHours: ["21:00", "09:00"],
    quietWeekdays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"],
  };
  expect(() => nextAllowedTime(new Date("2027-01-04T10:00:00Z"), every)).toThrow(RangeError);
});
