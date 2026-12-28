import { sql, type Kysely } from "kysely";
import type { ReminderDatabase } from "@sharadox/reminder-web-library/reminder-database/type";
import type { ReminderState } from "@sharadox/reminder-web-library/reminder-query/type";

/**
 * The query every reminder read starts from: each reminder as a `Reminder` (`id`, `identifier`, `subjectId`, `dueAt`
 * and its `state` computed from its facts), to filter and order further.
 *
 * @example
 * const due = await selectReminders(database).where("reminder.due_at", "<=", now).execute();
 */
export function selectReminders(database: Kysely<ReminderDatabase>) {
  return database.selectFrom("reminder").select((select) => [
    "reminder.id",
    "reminder.identifier",
    "reminder.subject_id as subjectId",
    "reminder.due_at as dueAt",
    sql<ReminderState>`case
        when ${select.exists(select.selectFrom("reminder_sent").whereRef("reminder_sent.reminder_id", "=", "reminder.id"))} then 'sent'
        when ${select.exists(select.selectFrom("reminder_canceled").whereRef("reminder_canceled.reminder_id", "=", "reminder.id"))} then 'canceled'
        else 'planned' end`.as("state"),
  ]);
}
