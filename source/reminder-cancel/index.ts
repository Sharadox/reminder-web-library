import type { Kysely } from "kysely";
import type { ReminderDatabase } from "@sharadox/reminder-web-library/reminder-database/type";
import type { ReminderCancelInput } from "@sharadox/reminder-web-library/reminder-cancel/type";

/**
 * Cancels a thing's planned reminders when it changes so that they no longer apply (a quotation accepted cancels its
 * follow-ups and its expiry warning; a payment cancels the request's reminders). Sent and already canceled ones stay
 * as they are. Answers how many were canceled. Run it in the transaction of the change.
 *
 * @example
 * await cancelReminders(database, { subjectId: quotation.id, identifiers: ["quotation-follow-up", "quotation-expiring"] });
 */
export async function cancelReminders(
  database: Kysely<ReminderDatabase>,
  { subjectId, identifiers }: ReminderCancelInput,
): Promise<number> {
  if (identifiers?.length === 0) return 0;
  const canceled = await database
    .insertInto("reminder_canceled")
    .columns(["reminder_id"])
    .expression((insert) => {
      let planned = insert
        .selectFrom("reminder")
        .select("reminder.id")
        .where("reminder.subject_id", "=", subjectId)
        .where((where) =>
          where.not(
            where.exists(where.selectFrom("reminder_sent").whereRef("reminder_sent.reminder_id", "=", "reminder.id")),
          ),
        )
        .where((where) =>
          where.not(
            where.exists(
              where.selectFrom("reminder_canceled").whereRef("reminder_canceled.reminder_id", "=", "reminder.id"),
            ),
          ),
        );
      if (identifiers) planned = planned.where("reminder.identifier", "in", identifiers);
      return planned;
    })
    .returning("id")
    .execute();
  return canceled.length;
}
