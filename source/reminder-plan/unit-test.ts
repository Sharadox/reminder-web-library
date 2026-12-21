import { afterEach, beforeEach, expect, test } from "vitest";
import type { Kysely } from "kysely";
import { planReminder } from "@sharadox/reminder-web-library/reminder-plan";
import { createTestReminderDatabase } from "@sharadox/reminder-web-library/test-reminder-database";
import type { ReminderDatabase } from "@sharadox/reminder-web-library/reminder-database/type";
import type { QuietTime } from "@sharadox/reminder-web-library/quiet-time/type";

let database: Kysely<ReminderDatabase>;
let close: () => Promise<void>;
beforeEach(async () => ({ database, close } = await createTestReminderDatabase()));
afterEach(() => close());

const LISBON: QuietTime = { timeZone: "Europe/Lisbon", quietHours: ["21:00", "09:00"], quietWeekdays: ["sunday"] };
const subjectId = "01900000-0000-7000-8000-000000000001";

test("plans a reminder at its time", async () => {
  const reminder = await planReminder(database, {
    identifier: "quotation-follow-up",
    subjectId,
    dueAt: new Date("2027-01-04T10:00:00Z"),
  });
  expect(reminder).toEqual({
    id: expect.stringMatching(/^[0-9a-f-]{36}$/),
    identifier: "quotation-follow-up",
    subjectId,
    dueAt: new Date("2027-01-04T10:00:00Z"),
    state: "planned",
  });
});

test("a time in the quiet hours moves to the next allowed one", async () => {
  // Saturday 23:00 in Lisbon → Monday 09:00.
  const reminder = await planReminder(
    database,
    { identifier: "payment-reminder", subjectId, dueAt: new Date("2027-01-02T23:00:00Z") },
    { quietTime: LISBON },
  );
  expect(reminder.dueAt).toEqual(new Date("2027-01-04T09:00:00Z"));
});

test("planning the same reminder again changes nothing", async () => {
  const plan = { identifier: "quotation-expiring", subjectId, dueAt: new Date("2027-01-04T10:00:00Z") };
  const first = await planReminder(database, plan);
  expect(await planReminder(database, plan)).toEqual(first);
  expect(await database.selectFrom("reminder").select("id").execute()).toHaveLength(1);
});

test("planning a canceled reminder again puts it back, and a sent one stays sent", async () => {
  const plan = { identifier: "quotation-expiring", subjectId, dueAt: new Date("2027-01-04T10:00:00Z") };
  const { id } = await planReminder(database, plan);
  await database.insertInto("reminder_canceled").values({ reminder_id: id }).execute();
  expect((await planReminder(database, plan)).state).toBe("planned");
  await database.insertInto("reminder_sent").values({ reminder_id: id }).execute();
  expect((await planReminder(database, plan)).state).toBe("sent");
});
