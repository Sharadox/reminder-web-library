import type { Kysely } from "kysely";
import type { z } from "zod";
import type { ReminderDatabase } from "@sharadox/reminder-web-library/reminder-database/type";

/** What an operation answers: its result, or the identifier of why it was refused. */
export type OperationAnswer<Output> = { result: Output } | { refused: string };

/** What the application gives every reminder operation. */
export interface ReminderOperationContext {
  database: Kysely<ReminderDatabase>;
}

/**
 * One API operation, declared once (agent-first): its name (`<object>-<verb>`), what it does, the way of the
 * subject's Action it needs (the application maps it to its Actions), its input and output schemas, and its handler.
 * The application's operation registry serves it as `/api/<object>/<verb>` and as a server action, and lists it in
 * OpenAPI and `llms.txt`.
 */
export interface ReminderOperation<Input, Output> {
  name: string;
  description: string;
  way: "create" | "read" | "write" | "delete";
  input: z.ZodType<Input>;
  output: z.ZodType<Output>;
  handle: (context: ReminderOperationContext, input: Input) => Promise<OperationAnswer<Output>>;
}
