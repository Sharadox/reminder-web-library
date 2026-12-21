import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Kysely } from "kysely";
import { sendDueReminders } from "@sharadox/reminder-web-library/reminder-send";
import { planReminder } from "@sharadox/reminder-web-library/reminder-plan";
import { readReminders } from "@sharadox/reminder-web-library/reminder-read";
import { createTestReminderDatabase } from "@sharadox/reminder-web-library/test-reminder-database";
import type { ReminderDatabase } from "@sharadox/reminder-web-library/reminder-database/type";
import type { QuietTime } from "@sharadox/reminder-web-library/quiet-time/type";
import type { ReminderRule } from "@sharadox/reminder-web-library/reminder-send/type";

let database: Kysely<ReminderDatabase>;
let close: () => Promise<void>;
beforeEach(async () => ({ database, close } = await createTestReminderDatabase()));
afterEach(() => close());

const LISBON: QuietTime = { timeZone: "Europe/Lisbon", quietHours: ["21:00", "09:00"], quietWeekdays: ["sunday"] };
const quotation = "01900000-0000-7000-8000-000000000001";
const payment = "01900000-0000-7000-8000-000000000002";
// The injected clock: Monday 2027-01-11, 10:07 in Lisbon (the hourly run).
const NOW = new Date("2027-01-11T10:07:00Z");

const rule = (holds = true): ReminderRule & { send: ReturnType<typeof vi.fn> } => ({
  holds: vi.fn(() => holds),
  send: vi.fn(async () => {}),
});

test("sends each due reminder once, in the order they are due, and leaves the rest for later", async () => {
  const followUp = await planReminder(database, {
    identifier: "quotation-follow-up",
    subjectId: quotation,
    dueAt: new Date("2027-01-07T09:00:00Z"),
  });
  const paymentReminder = await planReminder(database, {
    identifier: "payment-reminder",
    subjectId: payment,
    dueAt: new Date("2027-01-04T09:00:00Z"),
  });
  const later = await planReminder(database, {
    identifier: "quotation-follow-up",
    subjectId: quotation,
    dueAt: new Date("2027-01-14T09:00:00Z"),
  });
  const rules = { "quotation-follow-up": rule(), "payment-reminder": rule() };

  const summary = await sendDueReminders(database, { now: NOW, rules, quietTime: LISBON });
  expect(summary).toEqual({
    quiet: false,
    sent: [paymentReminder.id, followUp.id],
    canceled: [],
    failed: [],
    unknown: [],
  });
  expect(rules["quotation-follow-up"].send).toHaveBeenCalledWith({ ...followUp, state: "planned" }, expect.anything());
  expect(rules["payment-reminder"].send).toHaveBeenCalledTimes(1);
  expect((await readReminders(database, { subjectId: quotation })).map(({ id, state }) => [id, state])).toEqual([
    [followUp.id, "sent"],
    [later.id, "planned"],
  ]);

  const again = await sendDueReminders(database, { now: NOW, rules, quietTime: LISBON });
  expect(again.sent).toEqual([]);
  expect(rules["quotation-follow-up"].send).toHaveBeenCalledTimes(1);

  // Three days later, the second follow-up is due.
  const thursday = await sendDueReminders(database, { now: new Date("2027-01-14T09:07:00Z"), rules });
  expect(thursday.sent).toEqual([later.id]);
});

test("sends nothing in the quiet time: it waits for the next allowed run", async () => {
  await planReminder(database, {
    identifier: "payment-reminder",
    subjectId: payment,
    dueAt: new Date("2027-01-04T09:00Z"),
  });
  const rules = { "payment-reminder": rule() };
  // Monday 21:07 in Lisbon, then Sunday noon.
  for (const now of [new Date("2027-01-11T21:07:00Z"), new Date("2027-01-10T12:07:00Z")]) {
    expect(await sendDueReminders(database, { now, rules, quietTime: LISBON })).toEqual({
      quiet: true,
      sent: [],
      canceled: [],
      failed: [],
      unknown: [],
    });
  }
  expect(rules["payment-reminder"].send).not.toHaveBeenCalled();
});

test("a reminder whose condition no longer holds is canceled, never sent", async () => {
  const { id } = await planReminder(database, {
    identifier: "quotation-follow-up",
    subjectId: quotation,
    dueAt: new Date("2027-01-07T09:00:00Z"),
  });
  const answered = rule(false);
  const summary = await sendDueReminders(database, { now: NOW, rules: { "quotation-follow-up": answered } });
  expect(summary.canceled).toEqual([id]);
  expect(answered.holds).toHaveBeenCalledWith(expect.objectContaining({ id, subjectId: quotation }), expect.anything());
  expect(answered.send).not.toHaveBeenCalled();
  expect((await readReminders(database, { subjectId: quotation }))[0]!.state).toBe("canceled");
});

test("a send that fails is not recorded, and is tried again at the next run", async () => {
  const { id } = await planReminder(database, {
    identifier: "payment-reminder",
    subjectId: payment,
    dueAt: new Date("2027-01-04T09:00Z"),
  });
  const failing: ReminderRule = { holds: () => true, send: vi.fn().mockRejectedValueOnce(new Error("mail down")) };
  expect((await sendDueReminders(database, { now: NOW, rules: { "payment-reminder": failing } })).failed).toEqual([
    { id, reason: "mail down" },
  ]);
  expect((await readReminders(database, { subjectId: payment }))[0]!.state).toBe("planned");
  const thrower: ReminderRule = { holds: () => true, send: () => Promise.reject("not an error") };
  expect((await sendDueReminders(database, { now: NOW, rules: { "payment-reminder": thrower } })).failed).toEqual([
    { id, reason: "not an error" },
  ]);
  expect((await sendDueReminders(database, { now: NOW, rules: { "payment-reminder": failing } })).sent).toEqual([id]);
});

test("a reminder of a rule the caller doesn't know is left for a caller that does", async () => {
  const { id } = await planReminder(database, {
    identifier: "retired-rule",
    subjectId: payment,
    dueAt: new Date("2027-01-04T09:00Z"),
  });
  expect((await sendDueReminders(database, { now: NOW, rules: {} })).unknown).toEqual([id]);
  expect((await readReminders(database, { subjectId: payment }))[0]!.state).toBe("planned");
});

test("sends at most `limit` reminders a run, the oldest first", async () => {
  const days = [4, 5, 6];
  const planned = [];
  for (const day of days) {
    planned.push(
      await planReminder(database, {
        identifier: "payment-reminder",
        subjectId: payment,
        dueAt: new Date(`2027-01-0${day}T09:00Z`),
      }),
    );
  }
  const rules = { "payment-reminder": rule() };
  expect((await sendDueReminders(database, { now: NOW, rules, limit: 2 })).sent).toEqual([
    planned[0]!.id,
    planned[1]!.id,
  ]);
  expect((await sendDueReminders(database, { now: NOW, rules, limit: 2 })).sent).toEqual([planned[2]!.id]);
  await expect(sendDueReminders(database, { now: NOW, rules, limit: 0 })).rejects.toThrow(RangeError);
});

test("two runs at once send each reminder once", async () => {
  await planReminder(database, {
    identifier: "payment-reminder",
    subjectId: payment,
    dueAt: new Date("2027-01-04T09:00Z"),
  });
  const rules = { "payment-reminder": rule() };
  const [first, second] = await Promise.all([
    sendDueReminders(database, { now: NOW, rules }),
    sendDueReminders(database, { now: NOW, rules }),
  ]);
  expect(first.sent.length + second.sent.length).toBe(1);
  expect(rules["payment-reminder"].send).toHaveBeenCalledTimes(1);
});

test("a reminder canceled between the run's list and its turn is skipped", async () => {
  const first = await planReminder(database, {
    identifier: "payment-reminder",
    subjectId: payment,
    dueAt: new Date("2027-01-04T09:00Z"),
  });
  const second = await planReminder(database, {
    identifier: "quotation-follow-up",
    subjectId: quotation,
    dueAt: new Date("2027-01-05T09:00Z"),
  });
  const cancelSecond: ReminderRule = {
    holds: () => true,
    // The rule works in the run's transaction: what it does commits with the sent fact.
    send: async (_reminder, transaction) => {
      await transaction.insertInto("reminder_canceled").values({ reminder_id: second.id }).execute();
    },
  };
  const followUp = rule();
  const summary = await sendDueReminders(database, {
    now: NOW,
    rules: { "payment-reminder": cancelSecond, "quotation-follow-up": followUp },
  });
  expect(summary.sent).toEqual([first.id]);
  expect(summary.canceled).toEqual([]);
  expect(followUp.send).not.toHaveBeenCalled();
});

test("a reminder deleted between the run's list and its turn is skipped", async () => {
  const first = await planReminder(database, {
    identifier: "payment-reminder",
    subjectId: payment,
    dueAt: new Date("2027-01-04T09:00Z"),
  });
  const second = await planReminder(database, {
    identifier: "quotation-follow-up",
    subjectId: quotation,
    dueAt: new Date("2027-01-05T09:00Z"),
  });
  const deleteSecond: ReminderRule = {
    holds: () => true,
    send: async (_reminder, transaction) => {
      await transaction.deleteFrom("reminder").where("id", "=", second.id).execute();
    },
  };
  const summary = await sendDueReminders(database, {
    now: NOW,
    rules: { "payment-reminder": deleteSecond, "quotation-follow-up": rule() },
  });
  expect(summary).toEqual({ quiet: false, sent: [first.id], canceled: [], failed: [], unknown: [] });
});
