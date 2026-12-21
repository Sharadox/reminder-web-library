import { z } from "zod";
import { cancelReminders } from "@sharadox/reminder-web-library/reminder-cancel";
import type { ReminderOperation } from "@sharadox/reminder-web-library/reminder-operation/type";
import { readReminders } from "@sharadox/reminder-web-library/reminder-read";

const identifier = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  .max(100);

const reminder = z.object({
  id: z.uuid(),
  identifier,
  subjectId: z.uuid(),
  dueAt: z.date(),
  state: z.enum(["planned", "sent", "canceled"]),
});

const operation = <Input extends z.ZodType, Output extends z.ZodType>(declared: ReminderOperation<Input, Output>) =>
  declared;

/**
 * The reminder operations, each declared once for an application's operation registry (its API routes, server
 * actions, OpenAPI and `llms.txt`): `reminder-list` (a thing's reminders) and `reminder-cancel` (stop a thing's planned
 * ones). The hourly run is a scheduled route instead (`createReminderSendRoute`).
 *
 * @example
 * const list = createReminderOperations()["reminder-list"];
 * const { items } = await list.run(database, list.input.parse({ subjectId }));
 */
export function createReminderOperations() {
  return {
    "reminder-list": operation({
      name: "reminder-list",
      way: "read",
      description: "Lists a thing's reminders (planned, sent and canceled) in the order they are due.",
      input: z.object({ subjectId: z.uuid() }),
      output: z.object({ items: z.array(reminder) }),
      run: async (database, input) => ({ items: await readReminders(database, input) }),
    }),
    "reminder-cancel": operation({
      name: "reminder-cancel",
      way: "write",
      description: "Cancels a thing's planned reminders, of the rules given or of every rule; sent ones stay.",
      input: z.object({ subjectId: z.uuid(), identifiers: z.array(identifier).max(100).optional() }),
      output: z.object({ canceled: z.number().int().min(0) }),
      run: async (database, input) => ({ canceled: await cancelReminders(database, input) }),
    }),
  } satisfies Record<string, ReminderOperation>;
}
