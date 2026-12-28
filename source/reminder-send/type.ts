import type { Transaction } from "kysely";
import type { QuietTime } from "@sharadox/reminder-web-library/quiet-time/type";
import type { ReminderDatabase } from "@sharadox/reminder-web-library/reminder-database/type";
import type { Reminder } from "@sharadox/reminder-web-library/reminder-query/type";

/**
 * What a reminder rule does when one of its reminders is due: whether its condition still holds (else it is
 * canceled), and the sending itself (an email, a Communication: injected, so the engine depends on no mail library).
 * Both run inside the transaction that locks the reminder, which commits with the sent or canceled fact: a rule may
 * write in it, and the reminder's `id` is its idempotency key.
 */
export interface ReminderRule {
  holds: (reminder: Reminder, transaction: Transaction<ReminderDatabase>) => boolean | Promise<boolean>;
  send: (reminder: Reminder, transaction: Transaction<ReminderDatabase>) => void | Promise<void>;
}

/** One run of the reminder engine (the hourly cron). */
export interface ReminderSendOptions {
  /** The run's time: reminders due by then are sent (the injected clock). */
  now: Date;
  /** Each rule's identifier and what it does. */
  rules: Readonly<Record<string, ReminderRule>>;
  /** When nothing is sent: a run inside it sends nothing, and the due reminders wait for the next allowed run. */
  quietTime?: QuietTime;
  /** The most reminders one run handles (1 or more), 100 by default; the rest wait for the next run. */
  limit?: number;
}

/** What a run did, each list of reminder ids in the order they were due. */
export interface ReminderSendSummary {
  /** The run fell in the quiet time and did nothing. */
  quiet: boolean;
  sent: string[];
  /** Their condition no longer held. */
  canceled: string[];
  /** Their sending threw: nothing recorded, tried again next run. */
  failed: { id: string; reason: string }[];
  /** Of rules this run doesn't know: left planned. */
  unknown: string[];
}
