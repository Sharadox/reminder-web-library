import { afterEach, beforeEach, expect, test } from "vitest";
import type { Kysely } from "kysely";
import { planReminder } from "@sharadox/reminder-web-library/reminder-plan";
import { readReminders } from "@sharadox/reminder-web-library/reminder-read";
import { createTestReminderDatabase } from "@sharadox/reminder-web-library/test-reminder-database";
import type { ReminderDatabase } from "@sharadox/reminder-web-library/reminder-database/type";

let database: Kysely<ReminderDatabase>;
let close: () => Promise<void>;
beforeEach(async () => ({ database, close } = await createTestReminderDatabase()));
afterEach(() => close());

test("reads a thing's reminders in the order they are due", async () => {
  const subjectId = "01900000-0000-7000-8000-000000000001";
  await planReminder(database, { identifier: "b", subjectId, dueAt: new Date("2027-01-11T10:00:00Z") });
  await planReminder(database, { identifier: "a", subjectId, dueAt: new Date("2027-01-04T10:00:00Z") });
  await planReminder(database, {
    identifier: "a",
    subjectId: "01900000-0000-7000-8000-000000000002",
    dueAt: new Date("2027-01-04T10:00:00Z"),
  });
  expect((await readReminders(database, { subjectId })).map(({ identifier }) => identifier)).toEqual(["a", "b"]);
  expect(await readReminders(database, { subjectId: "01900000-0000-7000-8000-000000000003" })).toEqual([]);
});
