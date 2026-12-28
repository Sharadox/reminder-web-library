import type { MemoryDatabase } from "@sharadox/database-web-library/memory-database/type";
import type { ReminderDatabase } from "@sharadox/reminder-web-library/reminder-database/type";

/** A migrated reminders' database in memory, with a stand-in for the account system's actor table. */
export interface TestReminderDatabase extends MemoryDatabase<ReminderDatabase> {
  /** Adds a row to the stand-in `account.application_account` (whoever acts, for the audit columns), returning its id. */
  createActor: () => Promise<string>;
}
