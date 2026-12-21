import { afterEach, beforeEach, expect, test } from "vitest";
import type { Kysely } from "kysely";
import { reminderOperations } from "@sharadox/reminder-web-library/reminder-operation";
import { planReminder } from "@sharadox/reminder-web-library/reminder-plan";
import { createReminderTestDatabase } from "@sharadox/reminder-web-library/reminder-test-database";
import type { ReminderDatabase } from "@sharadox/reminder-web-library/reminder-database/type";

let database: Kysely<ReminderDatabase>;
let close: () => Promise<void>;
beforeEach(async () => ({ database, close } = await createReminderTestDatabase()));
afterEach(() => close());

const subjectId = "01900000-0000-7000-8000-000000000001";
const operation = (name: string) => reminderOperations.find((candidate) => candidate.name === name)!;
const call = async (name: string, input: unknown) => {
  const { input: schema, output, handle } = operation(name);
  const answer = await handle({ database }, schema.parse(input) as never);
  if ("result" in answer) output.parse(answer.result);
  return answer;
};

test("declares each operation once, with its description and schemas", () => {
  expect(reminderOperations.map(({ name, way }) => [name, way])).toEqual([
    ["reminder-list", "read"],
    ["reminder-cancel", "write"],
  ]);
  for (const { description } of reminderOperations) expect(description).toMatch(/\.$/);
});

test("lists a thing's reminders, as JSON", async () => {
  const { id } = await planReminder(database, {
    identifier: "payment-reminder",
    subjectId,
    dueAt: new Date("2027-01-04T09:00:00Z"),
  });
  expect(await call("reminder-list", { subjectId })).toEqual({
    result: {
      items: [{ id, identifier: "payment-reminder", subjectId, dueAt: "2027-01-04T09:00:00.000Z", state: "planned" }],
    },
  });
});

test("cancels a thing's planned reminders", async () => {
  await planReminder(database, { identifier: "payment-reminder", subjectId, dueAt: new Date("2027-01-04T09:00:00Z") });
  expect(await call("reminder-cancel", { subjectId, identifiers: ["payment-reminder"] })).toEqual({
    result: { canceled: 1 },
  });
  expect(await call("reminder-cancel", { subjectId })).toEqual({ result: { canceled: 0 } });
});

test("refuses input that isn't right before anything runs", () => {
  expect(operation("reminder-list").input.safeParse({ subjectId: "not-an-id" }).success).toBe(false);
  expect(operation("reminder-cancel").input.safeParse({ subjectId, identifiers: ["Not Kebab"] }).success).toBe(false);
});
