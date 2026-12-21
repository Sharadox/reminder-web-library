import { sql } from "kysely";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { Kysely } from "kysely";
import {
  REMINDER_MIGRATION_TABLE,
  migrateReminder,
  reminderMigrations,
} from "@sharadox/reminder-web-library/reminder-migration";
import { createReminderTestDatabase, TEST_ACTOR_TABLE } from "@sharadox/reminder-web-library/reminder-test-database";
import type { ReminderDatabase } from "@sharadox/reminder-web-library/reminder-database/type";

let database: Kysely<ReminderDatabase>;
let close: () => Promise<void>;
const SUBJECT = "01900000-0000-7000-8000-000000000001";
const ACTOR = "01900000-0000-7000-8000-0000000000aa";

beforeEach(async () => ({ database, close } = await createReminderTestDatabase()));
afterEach(() => close());

const addReminder = (identifier = "quotation-follow-up", dueAt = new Date("2027-01-04T09:00:00Z")) =>
  database
    .insertInto("reminder")
    .values({ identifier, subject_id: SUBJECT, due_at: dueAt })
    .returning("id")
    .executeTakeFirstOrThrow();

test("names its migrations, and applies them once in their own record table", async () => {
  expect(reminderMigrations({ schema: "platform", actorTable: TEST_ACTOR_TABLE }).map(({ name }) => name)).toEqual([
    "0001-reminder",
  ]);
  expect(await migrateReminder(database, { schema: "platform", actorTable: TEST_ACTOR_TABLE })).toEqual([]);
  const { rows } = await sql<{ name: string }>`select name from ${sql.table(REMINDER_MIGRATION_TABLE)}`.execute(
    database,
  );
  expect(rows.map(({ name }) => name)).toEqual(["0001-reminder"]);
});

test("refuses a schema or an actor table that isn't a plain name", () => {
  expect(() => reminderMigrations({ schema: "platform; drop", actorTable: TEST_ACTOR_TABLE })).toThrow();
  expect(() => reminderMigrations({ schema: "platform", actorTable: "account.x y" })).toThrow();
});

test("a reminder gets a UUIDv7 id and its audit columns, naming who acts", async () => {
  await sql`insert into account.application_account (id) values (${ACTOR})`.execute(database);
  const row = await database.transaction().execute(async (transaction) => {
    await sql`select set_config('platform.actor', ${ACTOR}, true)`.execute(transaction);
    const { id } = await transaction
      .insertInto("reminder")
      .values({ identifier: "payment-reminder", subject_id: SUBJECT, due_at: new Date("2027-01-04T09:00:00Z") })
      .returning("id")
      .executeTakeFirstOrThrow();
    return transaction.selectFrom("reminder").selectAll().where("id", "=", id).executeTakeFirstOrThrow();
  });
  expect(row.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7/);
  expect(row.created_by).toBe(ACTOR);
  expect(row.created_at).toBeInstanceOf(Date);
  expect(row.last_updated_at).toBeNull();
});

test("one reminder per rule, thing and time", async () => {
  await addReminder();
  await expect(addReminder()).rejects.toThrow(/duplicate key/);
  await addReminder("quotation-follow-up", new Date("2027-01-11T09:00:00Z"));
  await addReminder("quotation-expiring");
});

test("a rule's identifier is kebab case", async () => {
  await expect(addReminder("Quotation Follow Up")).rejects.toThrow(/check constraint/);
  await expect(addReminder("")).rejects.toThrow(/check constraint/);
});

test("a reminder is sent or canceled, never both, and each fact once", async () => {
  const { id } = await addReminder();
  await database.insertInto("reminder_sent").values({ reminder_id: id }).execute();
  await expect(database.insertInto("reminder_sent").values({ reminder_id: id }).execute()).rejects.toThrow(
    /duplicate key/,
  );
  await expect(database.insertInto("reminder_canceled").values({ reminder_id: id }).execute()).rejects.toThrow(
    /type rows/,
  );
});

test("a reminder's facts go with it", async () => {
  const { id } = await addReminder();
  await database.insertInto("reminder_canceled").values({ reminder_id: id }).execute();
  await database.deleteFrom("reminder").where("id", "=", id).execute();
  expect(await database.selectFrom("reminder_canceled").selectAll().execute()).toEqual([]);
});
