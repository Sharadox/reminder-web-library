import type { Weekday, ZonedParts } from "@sharadox/reminder-web-library/zoned-time/type";

const MINUTE = 60_000;

/** One formatter per time zone: making them is slow. */
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let found = formatters.get(timeZone);
  if (!found) {
    found = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      weekday: "long",
    });
    formatters.set(timeZone, found);
  }
  return found;
}

/** The wall clock's fields at an instant (to the minute). */
function wallClock(instant: number, timeZone: string): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const part of formatter(timeZone).formatToParts(new Date(instant))) fields[part.type] = part.value;
  return fields;
}

/** How far the zone's wall clock is ahead of UTC at an instant, in milliseconds (to the minute). */
function offset(instant: number, timeZone: string): number {
  const fields = wallClock(instant, timeZone);
  const wall = Date.UTC(+fields.year!, +fields.month! - 1, +fields.day!, +fields.hour!, +fields.minute!);
  return wall - Math.floor(instant / MINUTE) * MINUTE;
}

/**
 * What a wall clock in `timeZone` shows at `instant`: the date, the minutes since midnight and the weekday.
 *
 * @example
 * zonedParts(new Date("2027-07-04T23:30:00Z"), "Europe/Lisbon"); // { date: "2027-07-05", minutes: 30, weekday: "monday" }
 */
export function zonedParts(instant: Date, timeZone: string): ZonedParts {
  const fields = wallClock(instant.getTime(), timeZone);
  return {
    date: `${fields.year}-${fields.month}-${fields.day}`,
    minutes: +fields.hour! * 60 + +fields.minute!,
    weekday: fields.weekday!.toLowerCase() as Weekday,
  };
}

/**
 * The instant a wall clock in `timeZone` shows `time` (`hh:mm`, 24-hour) on `date` (`yyyy-mm-dd`). A time skipped
 * when the clocks go forward is read as that time after the jump (01:30 in Lisbon on the spring night is 02:30); a
 * time that happens twice when they go back is its later one. Throws `RangeError` for a date or time that isn't one.
 *
 * @example
 * zonedTime("2027-07-05", "09:00", "Europe/Lisbon"); // 2027-07-05T08:00:00.000Z
 */
export function zonedTime(date: string, time: string, timeZone: string): Date {
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const clock = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!day || !clock) throw new RangeError(`"${date} ${time}" is not a date and a time`);
  const wall = Date.UTC(+day[1]!, +day[2]! - 1, +day[3]!, +clock[1]!, +clock[2]!);
  if (new Date(wall).toISOString().slice(0, 10) !== date) throw new RangeError(`"${date}" is not a date`);
  const before = wall - offset(wall, timeZone);
  const after = wall - offset(before, timeZone);
  // Either reading the offset once is right, or the time falls in a change and the later reading wins.
  return new Date(Math.max(before, after));
}
