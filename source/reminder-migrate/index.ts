import { sql, type Kysely } from "kysely";
import { checkIdentifier } from "@sharadox/database-web-library/identifier";
import { migrate } from "@sharadox/database-web-library/migration";
import { createReminderMigrations, REMINDER_MIGRATION_TABLE } from "@sharadox/reminder-web-library/reminder-migration";
import type { ReminderMigrationOptions } from "@sharadox/reminder-web-library/reminder-migration/type";

/**
 * Creates or updates the reminder tables on their own, in their schema (`platform` by default, made when missing),
 * recorded in `reminder_migration`, then puts the connection's search path back. Returns the names applied. An
 * application composing several libraries (platform-web-library's `migratePlatform`) applies `createReminderMigrations`
 * itself instead.
 *
 * @example
 * await migrateReminder(database, { schema: "platform" });
 */
export async function migrateReminder<Schema>(
  database: Kysely<Schema>,
  options: ReminderMigrationOptions = {},
): Promise<string[]> {
  const schema = checkIdentifier(options.schema ?? "platform", "schema");
  return database.connection().execute(async (connection) => {
    const { rows } = await sql<{ path: string }>`select current_setting('search_path') as path`.execute(connection);
    try {
      await sql`create schema if not exists ${sql.id(schema)}`.execute(connection);
      await sql`select set_config('search_path', ${`${schema}, public`}, false)`.execute(connection);
      return await migrate(connection, createReminderMigrations({ ...options, schema }), {
        table: REMINDER_MIGRATION_TABLE,
      });
    } finally {
      await sql`select set_config('search_path', ${rows[0]!.path}, false)`.execute(connection);
    }
  });
}
