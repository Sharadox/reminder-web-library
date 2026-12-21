import { afterEach, beforeEach, expect, test } from "vitest";
import { createReminderOperations } from "@sharadox/reminder-web-library/reminder-operation";
import { planReminder } from "@sharadox/reminder-web-library/reminder-plan";
import { createTestReminderDatabase } from "@sharadox/reminder-web-library/test-reminder-database";
import type { TestReminderDatabase } from "@sharadox/reminder-web-library/test-reminder-database/type";

let memory: TestReminderDatabase;
beforeEach(async () => (memory = await createTestReminderDatabase()));
afterEach(() => memory.close());

const subjectId = "01900000-0000-7000-8000-000000000001";
const operations = createReminderOperations();
type Name = keyof typeof operations;

/** Calls an operation as the registry does: input parsed, run, output checked. */
async function call(name: Name, input: unknown) {
  const { input: schema, output, run } = operations[name];
  return output.parse(
    await (run as (database: unknown, input: unknown) => Promise<unknown>)(memory.database, schema.parse(input)),
  );
}

test("declares each operation once, named as its key, with its way and description", () => {
  expect(Object.values(operations).map(({ name, way }) => [name, way])).toEqual([
    ["reminder-list", "read"],
    ["reminder-cancel", "write"],
  ]);
  for (const [key, { name, description }] of Object.entries(operations)) {
    expect(name).toBe(key);
    expect(description).toMatch(/^[A-Z].*\.$/);
  }
});

test("lists a thing's reminders, and cancels its planned ones", async () => {
  const { id } = await planReminder(memory.database, {
    identifier: "payment-reminder",
    subjectId,
    dueAt: new Date("2027-01-04T09:00:00Z"),
  });
  expect(await call("reminder-list", { subjectId })).toEqual({
    items: [
      { id, identifier: "payment-reminder", subjectId, dueAt: new Date("2027-01-04T09:00:00Z"), state: "planned" },
    ],
  });
  expect(await call("reminder-cancel", { subjectId, identifiers: ["payment-reminder"] })).toEqual({ canceled: 1 });
  expect(await call("reminder-cancel", { subjectId })).toEqual({ canceled: 0 });
});

test("refuses input that isn't right before anything runs", () => {
  expect(operations["reminder-list"].input.safeParse({ subjectId: "not-an-id" }).success).toBe(false);
  expect(operations["reminder-cancel"].input.safeParse({ subjectId, identifiers: ["Not Kebab"] }).success).toBe(false);
});
