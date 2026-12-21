import type { Kysely } from "kysely";
import type { z } from "zod";
import type { ReminderDatabase } from "@sharadox/reminder-web-library/reminder-database/type";

/** The four ways of an Action in the account system. */
export type ReminderOperationWay = "create" | "read" | "write" | "delete";

/**
 * One operation an API (and an agent) can call, declared once: its name (`reminder-<verb>`, served at
 * `/api/reminder/<verb>`), the way of the Action it needs (the application picks the Action: the subject's, a
 * payment request's or a quotation's), what it does, its input and output schemas, and what runs it with the parsed
 * input.
 */
export interface ReminderOperation<Input extends z.ZodType = z.ZodType, Output extends z.ZodType = z.ZodType> {
  name: string;
  way: ReminderOperationWay;
  description: string;
  input: Input;
  output: Output;
  run: (database: Kysely<ReminderDatabase>, input: z.infer<Input>) => Promise<z.infer<Output>>;
}
