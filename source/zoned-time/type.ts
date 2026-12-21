/** A day of the week, in English, lowercase. */
export type Weekday = "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday";

/** What a wall clock in a time zone shows at an instant. */
export interface ZonedParts {
  /** The date there, `yyyy-mm-dd`. */
  date: string;
  /** The minutes since midnight there (0–1439). */
  minutes: number;
  /** The day of the week there. */
  weekday: Weekday;
}
