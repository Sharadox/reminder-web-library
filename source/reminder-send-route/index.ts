import { createHash, timingSafeEqual } from "node:crypto";
import type { ReminderSendRouteOptions } from "@sharadox/reminder-web-library/reminder-send-route/type";

/** Compares two texts in a time that doesn't tell how much of them matched. */
function sameText(given: string, expected: string): boolean {
  const digest = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

/**
 * The route handler of the hourly reminder run (`GET /api/reminder/send`): only the scheduler holding the secret runs
 * it (`Authorization: Bearer <secret>`, compared in constant time; refused with 401 and `{ "refused":
 * "authorization" }` otherwise, and always while no secret is set), and it answers `{ "result": <summary> }`.
 *
 * @example
 * // src/app/api/reminder/send/route.ts
 * export const GET = createReminderSendRoute({ secret: () => process.env.CRON_SECRET, send: () => sendDueReminders(database, options()) });
 */
export function createReminderSendRoute({ secret, send }: ReminderSendRouteOptions) {
  return async (request: Request): Promise<Response> => {
    const expected = secret();
    const given = request.headers.get("authorization") ?? "";
    if (!expected || !sameText(given, `Bearer ${expected}`)) {
      return Response.json({ refused: "authorization" }, { status: 401, headers: { "cache-control": "no-store" } });
    }
    return Response.json({ result: await send() }, { headers: { "cache-control": "no-store" } });
  };
}
