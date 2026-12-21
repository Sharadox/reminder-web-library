import { sql } from "kysely";
import { createMemoryDatabase } from "@sharadox/database-web-library/memory-database";
import type { ReminderDatabase } from "@sharadox/reminder-web-library/reminder-database/type";
import { migrateReminder } from "@sharadox/reminder-web-library/reminder-migrate";
import type { TestReminderDatabase } from "@sharadox/reminder-web-library/test-reminder-database/type";

/**
 * A Postgres in memory (PGlite) with the reminders' tables migrated into `platform`, the connection looking there first,
 * and a stand-in for the account system's `account.application_account` (an id): for this library's tests, and for
 * any application's tests of reminders without the account system. Needs `@electric-sql/pglite`.
 *
 * @example
 * const memory = await createTestReminderDatabase();
 * await planReminder(memory.database, { identifier: "payment-reminder", subjectId, dueAt });
 * await memory.close();
 */
export async function createTestReminderDatabase(): Promise<TestReminderDatabase> {
  const memory = await createMemoryDatabase<ReminderDatabase>();
  const { database } = memory;
  await sql`create schema account;
    create table account.application_account (id uuid primary key default uuidv7())`.execute(database);
  await migrateReminder(database);
  await sql`select set_config('search_path', 'platform, public', false)`.execute(database);
  return {
    ...memory,
    createActor: async () => {
      const { rows } = await sql<{
        id: string;
      }>`insert into account.application_account default values returning id`.execute(database);
      return rows[0]!.id;
    },
  };
}
