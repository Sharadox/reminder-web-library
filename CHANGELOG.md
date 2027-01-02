# Changelog

What changed in each version of `@sharadox/reminder-web-library`, newest first.

## 0.2.3

Documentation from its JSDoc: documentation.json, llms.txt and a short README, written by documentation-generate; a shorter agent guide.

## 0.2.2

Uses the newest development builds (web-library 0.12.1-development.75 and the libraries below it), so the Luis Pires Decor sites install one copy of each.

## 0.2.1

Pins the platform's shared development builds (time-web-library 0.5.0-development.65 and database-web-library 0.8.0-development.56), so every platform library gets one copy of each.

## 0.2.0

The wall clock (`zonedTime`, `zonedParts`, `Weekday`) comes from time-web-library's `zoned-time`, shared with the other libraries; reminder-web-library's own `zoned-time` entry point is gone.

## 0.1.0

- The reminder tables (`reminder`, `reminder_sent`, `reminder_canceled`) as forward-only migrations for any schema,
  built with database-web-library's helpers.
- `planReminder`, `cancelReminders`, `readReminders` and `sendDueReminders`: planned when their cause happens, checked
  again just before sending, sent exactly once with an injected sender, and canceled when their subject changes.
- Quiet hours and quiet weekdays in the company's time zone (`isQuietTime`, `nextAllowedTime`), with the clock changes
  handled (`zonedTime`, `zonedParts`).
- The scheduled route (`createReminderSendRoute`), the API operations `reminder-list` and `reminder-cancel`
  (`createReminderOperations`), and `createTestReminderDatabase` for tests.
