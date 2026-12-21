import type { Kysely } from "kysely";
import type { ReminderDatabase } from "@sharadox/reminder-web-library/reminder-database/type";
import type { ReminderPlan, ReminderPlanOptions } from "@sharadox/reminder-web-library/reminder-plan/type";
import { selectReminders } from "@sharadox/reminder-web-library/reminder-query";
import type { Reminder } from "@sharadox/reminder-web-library/reminder-query/type";
import { nextAllowedTime } from "@sharadox/reminder-web-library/quiet-time";

/**
 * Plans a reminder when its cause happens (a quotation sent plans its follow-ups and its expiry warning; a due date
 * plans the payment reminders). A due time in the quiet time moves to the next allowed one. Planning the same rule,
 * thing and time again changes nothing (it answers the reminder already there), except that a canceled one is
 * planned again (its condition holds again); a sent one stays sent. Run it in the transaction of its cause.
 *
 * @example
 * await planReminder(database, { identifier: "quotation-follow-up", subjectId: quotation.id, dueAt }, { quietTime });
 */
export async function planReminder(
  database: Kysely<ReminderDatabase>,
  { identifier, subjectId, dueAt }: ReminderPlan,
  { quietTime }: ReminderPlanOptions = {},
): Promise<Reminder> {
  const due = quietTime ? nextAllowedTime(dueAt, quietTime) : dueAt;
  const read = () =>
    selectReminders(database)
      .where("reminder.identifier", "=", identifier)
      .where("reminder.subject_id", "=", subjectId)
      .where("reminder.due_at", "=", due)
      .executeTakeFirstOrThrow();
  await database
    .insertInto("reminder")
    .values({ identifier, subject_id: subjectId, due_at: due })
    .onConflict((conflict) => conflict.constraint("reminder_identifier_subject_id_due_at_key").doNothing())
    .execute();
  const reminder = await read();
  if (reminder.state !== "canceled") return reminder;
  await database.deleteFrom("reminder_canceled").where("reminder_id", "=", reminder.id).execute();
  return { ...reminder, state: "planned" };
}
