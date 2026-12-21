import { afterEach, beforeEach, expect, test } from "vitest";
import type { Kysely } from "kysely";
import { selectReminders } from "@sharadox/reminder-web-library/reminder-query";
import { createReminderTestDatabase } from "@sharadox/reminder-web-library/reminder-test-database";
import type { ReminderDatabase } from "@sharadox/reminder-web-library/reminder-database/type";

let database: Kysely<ReminderDatabase>;
let close: () => Promise<void>;
beforeEach(async () => ({ database, close } = await createReminderTestDatabase()));
afterEach(() => close());

test("reads reminders with their state from their facts", async () => {
  const subjectId = "01900000-0000-7000-8000-000000000001";
  const rows = await database
    .insertInto("reminder")
    .values(
      ["a", "b", "c"].map((identifier) => ({
        identifier,
        subject_id: subjectId,
        due_at: new Date("2027-01-04T09:00Z"),
      })),
    )
    .returning(["id", "identifier"])
    .execute();
  await database.insertInto("reminder_sent").values({ reminder_id: rows[1]!.id }).execute();
  await database.insertInto("reminder_canceled").values({ reminder_id: rows[2]!.id }).execute();
  const reminders = await selectReminders(database).orderBy("reminder.identifier").execute();
  expect(reminders).toEqual([
    { id: rows[0]!.id, identifier: "a", subjectId, dueAt: new Date("2027-01-04T09:00Z"), state: "planned" },
    { id: rows[1]!.id, identifier: "b", subjectId, dueAt: new Date("2027-01-04T09:00Z"), state: "sent" },
    { id: rows[2]!.id, identifier: "c", subjectId, dueAt: new Date("2027-01-04T09:00Z"), state: "canceled" },
  ]);
});
