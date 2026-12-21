/** Where the reminder tables go, and whom their audit columns name. */
export interface ReminderMigrationOptions {
  /** The schema the migrations run in (first in the connection's search path), `platform` for example. */
  schema: string;
  /** The table of who acts (`account.application_account`): the audit columns reference it. */
  actorTable: string;
}
