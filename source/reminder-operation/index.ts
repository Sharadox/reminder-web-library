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
  dueAt: z.iso.datetime(),
  state: z.enum(["planned", "sent", "canceled"]),
});

const reminderList: ReminderOperation<{ subjectId: string }, { items: z.infer<typeof reminder>[] }> = {
  name: "reminder-list",
  description: "Lists a thing's reminders (planned, sent and canceled) in the order they are due.",
  way: "read",
  input: z.object({ subjectId: z.uuid() }),
  output: z.object({ items: z.array(reminder) }),
  handle: async ({ database }, input) => ({
    result: {
      items: (await readReminders(database, input)).map((item) => ({ ...item, dueAt: item.dueAt.toISOString() })),
    },
  }),
};

const reminderCancel: ReminderOperation<{ subjectId: string; identifiers?: string[] }, { canceled: number }> = {
  name: "reminder-cancel",
  description: "Cancels a thing's planned reminders, of the rules given or of every rule; sent ones stay.",
  way: "write",
  input: z.object({ subjectId: z.uuid(), identifiers: z.array(identifier).max(100).optional() }),
  output: z.object({ canceled: z.number().int().min(0) }),
  handle: async ({ database }, input) => ({ result: { canceled: await cancelReminders(database, input) } }),
};

/**
 * The reminder library's API operations, for the application's registry: `reminder-list` and `reminder-cancel`. The
 * hourly run is a scheduled route instead (`createReminderSendRoute`).
 *
 * @example
 * const registry = [...reminderOperations, ...leadOperations];
 */
export const reminderOperations = [reminderList, reminderCancel] as const;
