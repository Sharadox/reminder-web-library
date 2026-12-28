import { expect, test } from "vitest";
import { nextAllowedTime } from "@sharadox/reminder-web-library/quiet-time";

test("finding the next allowed time takes well under a millisecond", async ({ bench }) => {
  const lisbon = { timeZone: "Europe/Lisbon", quietHours: ["21:00", "09:00"], quietWeekdays: ["sunday"] } as const;
  const result = await bench("nextAllowedTime", () => nextAllowedTime(new Date("2027-01-02T22:30:00Z"), lisbon)).run();
  expect(result.latency.mean).toBeLessThan(1);
});
