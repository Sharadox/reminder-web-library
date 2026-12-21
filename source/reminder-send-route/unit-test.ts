import { expect, test, vi } from "vitest";
import { createReminderSendRoute } from "@sharadox/reminder-web-library/reminder-send-route";
import type { ReminderSendSummary } from "@sharadox/reminder-web-library/reminder-send/type";

const SUMMARY: ReminderSendSummary = { quiet: false, sent: ["a"], canceled: [], failed: [], unknown: [] };
const request = (authorization?: string) =>
  new Request("https://platform.example.com/api/reminder/send", {
    headers: authorization ? { authorization } : {},
  });

test("runs the engine for the scheduler holding the secret, and answers its summary", async () => {
  const send = vi.fn(async () => SUMMARY);
  const route = createReminderSendRoute({ secret: () => "cron-secret-of-32-characters-long", send });
  const response = await route(request("Bearer cron-secret-of-32-characters-long"));
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({ result: SUMMARY });
  expect(send).toHaveBeenCalledTimes(1);
});

test("refuses anyone else, and everyone while no secret is set", async () => {
  const send = vi.fn(async () => SUMMARY);
  const route = createReminderSendRoute({ secret: () => "cron-secret-of-32-characters-long", send });
  for (const authorization of [
    undefined,
    "Bearer wrong",
    "Bearer cron-secret-of-32-characters-lonG",
    "cron-secret-of-32-characters-long",
  ]) {
    const response = await route(request(authorization));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ refused: "authorization" });
  }
  const unset = createReminderSendRoute({ secret: () => undefined, send });
  expect((await unset(request("Bearer "))).status).toBe(401);
  const empty = createReminderSendRoute({ secret: () => "", send });
  expect((await empty(request("Bearer "))).status).toBe(401);
  expect(send).not.toHaveBeenCalled();
});
