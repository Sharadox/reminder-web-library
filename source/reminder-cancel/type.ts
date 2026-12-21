/** Which planned reminders to cancel: a thing's, of some rules or of all. */
export interface ReminderCancelInput {
  /** The thing that changed. */
  subjectId: string;
  /** Only these rules' reminders; every rule's when left out. */
  identifiers?: readonly string[];
}
