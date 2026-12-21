import type { QuietTime } from "@sharadox/reminder-web-library/quiet-time/type";

/** What to remind of: the rule, the thing it is about and when. */
export interface ReminderPlan {
  /** The rule's identifier, kebab case (`quotation-follow-up`). */
  identifier: string;
  /** The thing's id (a quotation, a payment request…). */
  subjectId: string;
  /** When it is due. */
  dueAt: Date;
}

/** How a reminder is planned. */
export interface ReminderPlanOptions {
  /** When nothing may be sent: a due time inside it moves to the next allowed time. */
  quietTime?: QuietTime;
}
