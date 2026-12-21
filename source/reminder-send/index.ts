import type { Kysely } from "kysely";
import { isQuietTime } from "@sharadox/reminder-web-library/quiet-time";
import type { ReminderDatabase } from "@sharadox/reminder-web-library/reminder-database/type";
import { selectReminders } from "@sharadox/reminder-web-library/reminder-query";
import type { ReminderSendOptions, ReminderSendSummary } from "@sharadox/reminder-web-library/reminder-send/type";

/** The most reminders one run handles unless told otherwise. */
const LIMIT = 100;

/** How one reminder's turn ended. */
type Outcome = "sent" | "canceled" | "unknown" | "skipped";

/**
 * Sends the reminders due by `now`, oldest first, each exactly once: every reminder is locked in its own transaction
 * (another run at the same time waits, then skips it), looked at again (still there and planned), its rule's condition checked (canceled
 * when it no longer holds), sent through the rule, and recorded as sent in the same transaction. A send that throws
 * records nothing and is tried again at the next run; a rule the caller doesn't know is left planned. A run inside
 * the quiet time sends nothing.
 *
 * @example
 * const summary = await sendDueReminders(database, { now: new Date(), rules, quietTime });
 */
export async function sendDueReminders(
  database: Kysely<ReminderDatabase>,
  { now, rules, quietTime, limit = LIMIT }: ReminderSendOptions,
): Promise<ReminderSendSummary> {
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError("a run's limit is a whole number from 1");
  const summary: ReminderSendSummary = { quiet: false, sent: [], canceled: [], failed: [], unknown: [] };
  if (quietTime && isQuietTime(now, quietTime)) return { ...summary, quiet: true };

  const due = await selectReminders(database)
    .where("reminder.due_at", "<=", now)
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
    )
    .orderBy("reminder.due_at")
    .orderBy("reminder.id")
    .limit(limit)
    .execute();

  for (const { id } of due) {
    let outcome: Outcome;
    try {
      outcome = await database.transaction().execute(async (transaction): Promise<Outcome> => {
        // Locked until the commit: a run at the same time waits, then finds it no longer planned.
        const reminder = await selectReminders(transaction)
          .where("reminder.id", "=", id)
          .forUpdate()
          .executeTakeFirst();
        if (reminder?.state !== "planned") return "skipped";
        const rule = rules[reminder.identifier];
        if (!rule) return "unknown";
        if (!(await rule.holds(reminder, transaction))) {
          await transaction.insertInto("reminder_canceled").values({ reminder_id: id }).execute();
          return "canceled";
        }
        await rule.send(reminder, transaction);
        await transaction.insertInto("reminder_sent").values({ reminder_id: id }).execute();
        return "sent";
      });
    } catch (error) {
      summary.failed.push({ id, reason: error instanceof Error ? error.message : String(error) });
      continue;
    }
    if (outcome !== "skipped") summary[outcome].push(id);
  }
  return summary;
}
