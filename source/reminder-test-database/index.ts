import { sql, type Kysely } from "kysely";
import { createMemoryDatabase } from "@sharadox/database-web-library/memory-database";
import type { ReminderDatabase } from "@sharadox/reminder-web-library/reminder-database/type";
import { migrateReminder } from "@sharadox/reminder-web-library/reminder-migration";

/** The actor table the test database's audit columns reference. */
export const TEST_ACTOR_TABLE = "account.application_account";

/**
 * For tests: a Postgres in memory (PGlite) with the reminder tables in the schema `platform`, its audit columns
 * referencing an `account.application_account` table of ids only. Needs `@electric-sql/pglite`.
 *
 * @example
 * const { database, close } = await createReminderTestDatabase();
 */
export async function createReminderTestDatabase(): Promise<{
  database: Kysely<ReminderDatabase>;
  close: () => Promise<void>;
}> {
  const { database, close } = await createMemoryDatabase<ReminderDatabase>();
  await sql`
    create schema account;
    create table account.application_account (id uuid primary key);
    create schema platform;
    set search_path = platform, public;
  `.execute(database);
  await migrateReminder(database, { schema: "platform", actorTable: TEST_ACTOR_TABLE });
  return { database, close };
}
