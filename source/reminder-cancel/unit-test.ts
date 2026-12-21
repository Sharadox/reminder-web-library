import { afterEach, beforeEach, expect, test } from "vitest";
import type { Kysely } from "kysely";
import { cancelReminders } from "@sharadox/reminder-web-library/reminder-cancel";
import { planReminder } from "@sharadox/reminder-web-library/reminder-plan";
import { readReminders } from "@sharadox/reminder-web-library/reminder-read";
import { createReminderTestDatabase } from "@sharadox/reminder-web-library/reminder-test-database";
import type { ReminderDatabase } from "@sharadox/reminder-web-library/reminder-database/type";

let database: Kysely<ReminderDatabase>;
let close: () => Promise<void>;
beforeEach(async () => ({ database, close } = await createReminderTestDatabase()));
afterEach(() => close());

const quotation = "01900000-0000-7000-8000-000000000001";
const other = "01900000-0000-7000-8000-000000000002";
const at = (day: number) => new Date(`2027-01-${String(day).padStart(2, "0")}T10:00:00Z`);

test("cancels a thing's planned reminders when it changes, and only its own", async () => {
  await planReminder(database, { identifier: "quotation-follow-up", subjectId: quotation, dueAt: at(4) });
  await planReminder(database, { identifier: "quotation-follow-up", subjectId: quotation, dueAt: at(11) });
  await planReminder(database, { identifier: "quotation-expiring", subjectId: quotation, dueAt: at(25) });
  await planReminder(database, { identifier: "quotation-follow-up", subjectId: other, dueAt: at(4) });

  expect(await cancelReminders(database, { subjectId: quotation, identifiers: ["quotation-follow-up"] })).toBe(2);
  expect((await readReminders(database, { subjectId: quotation })).map(({ state }) => state)).toEqual([
    "canceled",
    "canceled",
    "planned",
  ]);
  expect(await cancelReminders(database, { subjectId: quotation })).toBe(1);
  expect(await cancelReminders(database, { subjectId: quotation })).toBe(0);
  expect((await readReminders(database, { subjectId: other }))[0]!.state).toBe("planned");
});

test("a sent reminder stays sent", async () => {
  const { id } = await planReminder(database, { identifier: "review-request", subjectId: quotation, dueAt: at(4) });
  await database.insertInto("reminder_sent").values({ reminder_id: id }).execute();
  expect(await cancelReminders(database, { subjectId: quotation })).toBe(0);
  expect((await readReminders(database, { subjectId: quotation }))[0]!.state).toBe("sent");
});

test("an empty list of rules cancels nothing", async () => {
  await planReminder(database, { identifier: "review-request", subjectId: quotation, dueAt: at(4) });
  expect(await cancelReminders(database, { subjectId: quotation, identifiers: [] })).toBe(0);
});
