import type { Kysely } from "kysely";
import type { ReminderDatabase } from "@sharadox/reminder-web-library/reminder-database/type";
import { selectReminders } from "@sharadox/reminder-web-library/reminder-query";
import type { Reminder } from "@sharadox/reminder-web-library/reminder-query/type";
import type { ReminderReadInput } from "@sharadox/reminder-web-library/reminder-read/type";

/**
 * A thing's reminders, planned, sent and canceled, in the order they are due (a thing has a few: no paging).
 *
 * @example
 * const reminders = await readReminders(database, { subjectId: paymentRequest.id });
 */
export function readReminders(
  database: Kysely<ReminderDatabase>,
  { subjectId }: ReminderReadInput,
): Promise<Reminder[]> {
  return selectReminders(database)
    .where("reminder.subject_id", "=", subjectId)
    .orderBy("reminder.due_at")
    .orderBy("reminder.id")
    .execute();
}
