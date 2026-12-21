import type { ReminderSendSummary } from "@sharadox/reminder-web-library/reminder-send/type";

/** What the scheduled route needs. */
export interface ReminderSendRouteOptions {
  /** The scheduler's secret (Vercel Cron sends `Authorization: Bearer <CRON_SECRET>`), read at each request. */
  secret: () => string | undefined;
  /** One run of the engine: `sendDueReminders` with the application's rules, clock and quiet time. */
  send: () => Promise<ReminderSendSummary>;
}
