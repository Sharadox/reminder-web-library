import type { ColumnType, Generated } from "kysely";

/** Who made and last changed a row, and when: filled by the audit trigger, never written by hand. */
export interface AuditColumns {
  created_at: ColumnType<Date, Date | undefined, never>;
  created_by: ColumnType<string | null, string | null | undefined, never>;
  last_updated_at: ColumnType<Date | null, never, never>;
  last_updated_by: ColumnType<string | null, never, never>;
}

/** A planned reminder: send the rule `identifier` about the thing `subject_id` at `due_at`. */
export interface ReminderTable extends AuditColumns {
  id: Generated<string>;
  identifier: string;
  subject_id: string;
  due_at: Date;
}

/** A fact about a reminder: it was sent, or canceled (its condition no longer held). */
export interface ReminderFactTable extends AuditColumns {
  id: Generated<string>;
  reminder_id: string;
}

/** The reminder library's tables, as Kysely sees them. */
export interface ReminderDatabase {
  reminder: ReminderTable;
  reminder_sent: ReminderFactTable;
  reminder_canceled: ReminderFactTable;
}
