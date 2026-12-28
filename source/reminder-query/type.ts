/** Where a reminder is: waiting to be sent, sent, or canceled (its condition no longer held). */
export type ReminderState = "planned" | "sent" | "canceled";

/** A reminder: the rule `identifier` about the thing `subjectId`, due at `dueAt`. */
export interface Reminder {
  id: string;
  identifier: string;
  subjectId: string;
  dueAt: Date;
  state: ReminderState;
}
