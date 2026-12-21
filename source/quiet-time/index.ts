import type { QuietTime } from "@sharadox/reminder-web-library/quiet-time/type";
import { zonedParts, zonedTime } from "@sharadox/reminder-web-library/zoned-time";

const DAY = 86_400_000;

/**
 * A time of day (`hh:mm`, 24-hour) as minutes since midnight; throws `RangeError` otherwise.
 *
 * @example
 * readTimeOfDay("21:30"); // 1290
 */
export function readTimeOfDay(time: string): number {
  const clock = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!clock) throw new RangeError(`"${time}" is not a time of day`);
  return +clock[1]! * 60 + +clock[2]!;
}

/**
 * Whether nothing may be sent at `instant`: within the quiet hours or on a quiet weekday, in the company's time zone.
 *
 * @example
 * isQuietTime(new Date("2027-01-04T22:00:00Z"), { timeZone: "Europe/Lisbon", quietHours: ["21:00", "09:00"] }); // true
 */
export function isQuietTime(instant: Date, { timeZone, quietHours, quietWeekdays = [] }: QuietTime): boolean {
  const { minutes, weekday } = zonedParts(instant, timeZone);
  if (quietWeekdays.includes(weekday)) return true;
  const start = readTimeOfDay(quietHours[0]);
  const end = readTimeOfDay(quietHours[1]);
  return start <= end ? minutes >= start && minutes < end : minutes >= start || minutes < end;
}

/**
 * The first instant from `instant` on when sending is allowed: `instant` itself when it isn't quiet, otherwise the
 * end of the quiet hours (or midnight after a quiet weekday) on the first day that allows it, with the clock changes
 * of the time zone taken into account. Throws `RangeError` when every weekday is quiet.
 *
 * @example
 * // Saturday 22:30 in Lisbon, with quiet nights and Sundays: Monday 09:00.
 * nextAllowedTime(new Date("2027-01-02T22:30:00Z"), lisbon); // 2027-01-04T09:00:00.000Z
 */
export function nextAllowedTime(instant: Date, quietTime: QuietTime): Date {
  if (new Set(quietTime.quietWeekdays).size >= 7) throw new RangeError("every weekday is quiet");
  if (!isQuietTime(instant, quietTime)) return instant;
  const today = zonedParts(instant, quietTime.timeZone).date;
  // A week with an allowed day has an allowed time within eight days: the search always ends.
  for (let ahead = 0; ; ahead += 1) {
    const date = new Date(Date.parse(today) + ahead * DAY).toISOString().slice(0, 10);
    for (const time of ["00:00", quietTime.quietHours[1]]) {
      const candidate = zonedTime(date, time, quietTime.timeZone);
      if (candidate > instant && !isQuietTime(candidate, quietTime)) return candidate;
    }
  }
}
