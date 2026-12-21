import type { Weekday } from "@sharadox/reminder-web-library/zoned-time/type";

/** When nothing may be sent: daily quiet hours and whole quiet weekdays, in the company's time zone. */
export interface QuietTime {
  /** The company's time zone (`Europe/Lisbon`). */
  timeZone: string;
  /** From when to when, `hh:mm` each; it runs over midnight when the start is later (`["21:00", "09:00"]`). Equal: none. */
  quietHours: readonly [string, string];
  /** Whole days nothing is sent (`["sunday"]`); none by default. */
  quietWeekdays?: readonly Weekday[];
}
