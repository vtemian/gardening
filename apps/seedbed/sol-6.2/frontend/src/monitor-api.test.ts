import { deepStrictEqual, rejects, strictEqual } from "node:assert/strict";
import { test } from "node:test";
import { request } from "./api.ts";
import { createMonitor, setMonitorActivity } from "./monitor-api.ts";

await test("should show the first validation error when a monitor is rejected", async (context) => {
  context.mock.method(globalThis, "fetch", () =>
    Promise.resolve(
      Response.json({ detail: [{ msg: "Invalid URL" }, { msg: "Name is required" }] }, { status: 422 }),
    ),
  );

  await rejects(createMonitor({ name: "Website", url: "invalid", interval_minutes: 5 }), {
    message: "Invalid URL",
  });
});

await test("should preserve the API error text when a validation message contains an object", async (context) => {
  context.mock.method(globalThis, "fetch", () =>
    Promise.resolve(Response.json({ detail: [{ msg: { reason: "Invalid URL" } }] }, { status: 422 })),
  );

  await rejects(createMonitor({ name: "Website", url: "invalid", interval_minutes: 5 }), {
    message: "[object Object]",
  });
});

await test("should send JSON when pausing a monitor", async (context) => {
  const intercept = context.mock.method(globalThis, "fetch", () => Promise.resolve(new Response("null")));

  await setMonitorActivity("/monitors/7", false);

  deepStrictEqual(intercept.mock.calls[0]?.arguments, [
    "/api/monitors/7/activity",
    { method: "PATCH", body: '{"active":false}', headers: { "Content-Type": "application/json" } },
  ]);
});

await test("should accept an empty response when a monitor is deleted", async (context) => {
  context.mock.method(globalThis, "fetch", () => Promise.resolve(new Response(null, { status: 204 })));

  strictEqual(await request("/monitors/7", { method: "DELETE" }), undefined);
});
