/** Where the reminder tables go, and whom their audit columns name. */
export interface ReminderMigrationOptions {
  /** The schema of the tables (`platform` by default). */
  schema?: string;
  /** The table of whoever acts, which the audit columns reference (`account.application_account` by default). */
  actorTable?: string;
}
