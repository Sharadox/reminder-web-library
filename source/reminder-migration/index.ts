import type { Kysely } from "kysely";
import { auditMigration } from "@sharadox/database-web-library/audit-migration";
import { migrate } from "@sharadox/database-web-library/migration";
import type { Migration } from "@sharadox/database-web-library/migration/type";
import { createTypeCheck } from "@sharadox/database-web-library/type-check-create";
import { typeCountMigration } from "@sharadox/database-web-library/type-count-migration";
import { createTypeTable } from "@sharadox/database-web-library/type-table-create";
import type { ReminderMigrationOptions } from "@sharadox/reminder-web-library/reminder-migration/type";

/** The table that records which reminder migrations a database has applied, when they run on their own. */
export const REMINDER_MIGRATION_TABLE = "reminder_migration";

/**
 * The reminder tables, forward only, for a schema (the migrations run with it first in the search path): `reminder`
 * (a rule's identifier, the thing it is about and when it is due; one per rule, thing and time), and its facts
 * `reminder_sent` and `reminder_canceled` (at most one of the two). The first migration also writes the schema's
 * audit and type-count functions (`create or replace`), so the library works alone or beside others.
 *
 * @example
 * const migrations = reminderMigrations({ schema: "platform", actorTable: "account.application_account" });
 */
export function reminderMigrations({ schema, actorTable }: ReminderMigrationOptions): Migration[] {
  return [
    {
      name: "0001-reminder",
      sql: `
      ${auditMigration({ schema, actorTable })}
      ${typeCountMigration(schema)}
      create table reminder (
        id uuid primary key default uuidv7() check (uuid_extract_version(id) = 7),
        identifier text not null check (identifier ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(identifier) <= 100),
        subject_id uuid not null,
        due_at timestamptz not null,
        constraint reminder_identifier_subject_id_due_at_key unique (identifier, subject_id, due_at)
      );
      select audit_columns('reminder');
      create index reminder_subject_id on reminder (subject_id);
      create index reminder_due_at on reminder (due_at);
      ${createTypeTable("reminder_sent", "reminder")}
      ${createTypeTable("reminder_canceled", "reminder")}
      ${createTypeCheck("reminder", ["reminder_sent", "reminder_canceled"], "at-most-one")}`,
    },
  ];
}

/**
 * Creates or updates the reminder tables on their own, tracked in `reminder_migration`. Returns the names applied. An
 * application composing several libraries (platform-web-library's `migratePlatform`) applies `reminderMigrations`
 * itself instead.
 *
 * @example
 * await migrateReminder(database, { schema: "platform", actorTable: "account.application_account" });
 */
export function migrateReminder<Schema>(
  database: Kysely<Schema>,
  options: ReminderMigrationOptions,
): Promise<string[]> {
  return migrate(database, reminderMigrations(options), { table: REMINDER_MIGRATION_TABLE });
}
