import { expect, test } from "vitest";
import { zonedParts, zonedTime } from "@sharadox/reminder-web-library/zoned-time";

test("reads an instant's wall clock in a time zone", () => {
  expect(zonedParts(new Date("2027-01-04T21:30:15.250Z"), "Europe/Lisbon")).toEqual({
    date: "2027-01-04",
    minutes: 21 * 60 + 30,
    weekday: "monday",
  });
  expect(zonedParts(new Date("2027-07-04T23:30:00Z"), "Europe/Lisbon")).toEqual({
    date: "2027-07-05",
    minutes: 30,
    weekday: "monday",
  });
});

test("turns a wall clock in a time zone into its instant, in winter and in summer", () => {
  expect(zonedTime("2027-01-04", "09:00", "Europe/Lisbon").toISOString()).toBe("2027-01-04T09:00:00.000Z");
  expect(zonedTime("2027-07-05", "09:00", "Europe/Lisbon").toISOString()).toBe("2027-07-05T08:00:00.000Z");
  expect(zonedTime("2027-07-05", "09:00", "America/New_York").toISOString()).toBe("2027-07-05T13:00:00.000Z");
});

test("a wall clock skipped when the clocks go forward is read as the same time after the jump", () => {
  // Lisbon, 2026-03-29: 01:00 becomes 02:00, so 01:30 never happens; 02:30 (01:30 UTC) is used.
  expect(zonedTime("2026-03-29", "01:30", "Europe/Lisbon").toISOString()).toBe("2026-03-29T01:30:00.000Z");
});

test("a wall clock that happens twice when the clocks go back is its later time", () => {
  // Lisbon, 2026-10-25: 02:00 becomes 01:00, so 01:30 happens at 00:30 and at 01:30 UTC.
  expect(zonedTime("2026-10-25", "01:30", "Europe/Lisbon").toISOString()).toBe("2026-10-25T01:30:00.000Z");
});

test("refuses a date or a time that isn't one", () => {
  expect(() => zonedTime("2027-1-4", "09:00", "Europe/Lisbon")).toThrow(RangeError);
  expect(() => zonedTime("2027-02-30", "09:00", "Europe/Lisbon")).toThrow(RangeError);
  expect(() => zonedTime("2027-01-04", "24:00", "Europe/Lisbon")).toThrow(RangeError);
  expect(() => zonedTime("2027-01-04", "9:00", "Europe/Lisbon")).toThrow(RangeError);
});
