# @sharadox/reminder-web-library

Timed reminders for web applications, each sent exactly once: a quotation's follow-ups and its expiry warning, unpaid
payment reminders, the review request after a delivery, anything that must go out at a time unless something changed
first.

- **Planned when their cause happens:** `planReminder` stores "send rule X about thing Y at time T" (one per rule,
  thing and time; planning it again changes nothing).
- **Checked again just before sending:** each rule's `holds` says whether its condition still holds; otherwise the
  reminder is canceled, never sent.
- **Sent once:** each due reminder is locked in its own transaction and recorded as sent in the same transaction as
  its sending; a send that throws records nothing and is tried again at the next run.
- **Quiet time:** nothing is sent in the company's quiet hours or on its quiet weekdays (Lisbon's 21:00–09:00 and
  Sundays for Luis Pires Decor), in its time zone, summer time included: those wait for the next allowed run.
- **Canceled when their subject changes:** `cancelReminders` for a thing (and some rules).
- **The sending is injected:** a rule's `send` does the email or Communication, so the engine depends on no mail
  library.

## Install

```sh
pnpm add @sharadox/reminder-web-library kysely
pnpm add -D @electric-sql/pglite   # for createTestReminderDatabase in tests
```

## Tables

In the application's schema (the migrations run with it first in the search path), by the workspace's Database rules:

| Table               | Columns                                 | Notes                                                             |
| ------------------- | --------------------------------------- | ----------------------------------------------------------------- |
| `reminder`          | identifier (a rule), subject_id, due_at | Unique on (identifier, subject_id, due_at); identifier kebab case |
| `reminder_sent`     | reminder_id (unique)                    | Fact                                                              |
| `reminder_canceled` | reminder_id (unique)                    | Fact; at most one of the two facts per reminder (at commit)       |

Every table has a UUIDv7 `id` and the audit columns (`created_at`, `created_by`, `last_updated_at`,
`last_updated_by`); a fact's time is its `created_at`. `subject_id` names a thing of any library: no foreign key.

## API

Each export has its own entry point (`@sharadox/reminder-web-library/<name>`); types are in `…/<name>/type`.

### `reminder-migration`, `reminder-migrate`

- `createReminderMigrations({ schema?, actorTable? })` → `Migration[]` (`0001-reminder`; `platform` and
  `account.application_account` by default): the tables, and the schema's audit and type-count functions from
  database-web-library (`create or replace`). An application composing several libraries applies them in its own
  migration run (platform-web-library's `migratePlatform`).
- `migrateReminder(database, options?)` → names applied, on their own: the schema made when missing, recorded in
  `REMINDER_MIGRATION_TABLE` (`reminder_migration`), the connection's search path put back.

```ts
await migrateReminder(database, { schema: "platform" });
```

### `reminder-plan`: `planReminder(database, { identifier, subjectId, dueAt }, { quietTime? })` → `Reminder`

Plans a reminder; a `dueAt` in the quiet time moves to the next allowed time. The same rule, thing and time again
answers the reminder already there; a canceled one is planned again, a sent one stays sent. Run it in the transaction
of its cause.

```ts
await planReminder(transaction, { identifier: "quotation-follow-up", subjectId: quotation.id, dueAt }, { quietTime });
```

### `reminder-cancel`: `cancelReminders(database, { subjectId, identifiers? })` → number canceled

Cancels a thing's planned reminders (of the rules given, or all); sent ones stay.

### `reminder-read`: `readReminders(database, { subjectId })` → `Reminder[]`

A thing's reminders in the order they are due. `Reminder` is `{ id, identifier, subjectId, dueAt, state }`, `state`
being `planned`, `sent` or `canceled` (`ReminderState`, in `reminder-query/type`).

### `reminder-query`: `selectReminders(database)`

The Kysely query every read starts from, each row a `Reminder`, to filter further.

### `reminder-send`: `sendDueReminders(database, { now, rules, quietTime?, limit? })` → `ReminderSendSummary`

One run (the hourly cron): the reminders due by `now` (the injected clock), oldest first, at most `limit` (100). Each
is locked, looked at again, checked with its rule's `holds`, sent with its `send`, and recorded, in one transaction:
two runs at once send it once. `rules` maps each rule's identifier to a `ReminderRule`:

```ts
const rules: Record<string, ReminderRule> = {
  "quotation-follow-up": {
    holds: (reminder) => isStillSent(reminder.subjectId),
    send: (reminder) => sendQuotationFollowUp(reminder.subjectId, { idempotencyKey: reminder.id }),
  },
};
const summary = await sendDueReminders(database, { now: new Date(), rules, quietTime });
// { quiet, sent: [ids], canceled: [ids], failed: [{ id, reason }], unknown: [ids] }
```

`holds` and `send` get the reminder and the run's transaction (what they write commits with the sent fact). A run in
the quiet time answers `quiet: true` and does nothing; a rule the run doesn't know leaves its reminders planned
(`unknown`).

### `reminder-send-route`: `createReminderSendRoute({ secret, send })` → `(request) => Promise<Response>`

The handler of `GET /api/reminder/send` for Vercel Cron: `Authorization: Bearer <secret>` compared in constant time,
401 `{ "refused": "authorization" }` otherwise (and always while no secret is set), `{ "result": <summary> }` when run.

```ts
// src/app/api/reminder/send/route.ts
export const GET = createReminderSendRoute({
  secret: () => process.env.CRON_SECRET,
  send: () => sendDueReminders(database, { now: new Date(), rules, quietTime }),
});
```

### `reminder-operation`: `createReminderOperations()`

The API operations, declared once for the application's registry, each `{ name, way, description, input, output, run }`
(zod schemas): `reminder-list` (read) and `reminder-cancel` (write).

```ts
const list = createReminderOperations()["reminder-list"];
const { items } = await list.run(database, list.input.parse({ subjectId }));
```

### `quiet-time`

- `isQuietTime(instant, quietTime)` → boolean.
- `nextAllowedTime(instant, quietTime)` → `Date`: the instant itself when allowed, else the end of the quiet hours (or
  midnight after a quiet weekday) on the first day that allows it. Throws `RangeError` when every weekday is quiet.
- `readTimeOfDay("21:30")` → 1290.
- `QuietTime` is `{ timeZone, quietHours: [start, end], quietWeekdays? }`; hours run over midnight when the start is
  later, and equal hours mean none.

### `zoned-time`

- `zonedParts(instant, timeZone)` → `{ date: "yyyy-mm-dd", minutes, weekday }`.
- `zonedTime(date, time, timeZone)` → `Date`: a wall clock to its instant. A time skipped when the clocks go forward
  is read after the jump; a time that happens twice is its later one.

### `test-reminder-database`: `createTestReminderDatabase()` → `{ database, close, createActor }`

For tests: PGlite with the tables in `platform`, the audit columns referencing a stand-in `account.application_account`
(`createActor` adds one).

### `reminder-database/type`

`ReminderDatabase`, the Kysely types of the tables.

## License

Licença de Código Aberto Sharadox (Sharadox Open Source License), versão 0.3.0. See [LICENSE.md](LICENSE.md): the [Portuguese text](source/license/portuguese.md) is the binding one, the [English translation](source/license/english.md) is for convenience.
