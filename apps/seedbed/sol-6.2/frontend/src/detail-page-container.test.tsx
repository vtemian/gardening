import { deepStrictEqual, rejects, strictEqual } from "node:assert/strict";
import { test } from "node:test";
import { readMonitorDetail } from "./monitor-api.ts";

await test("should read monitor detail when the API returns the monitor", async (context) => {
  const detail = {
    id: 7,
    name: "Website",
    url: "https://example.com/",
    interval_minutes: 5,
    active: true,
    status: "up",
    checks: [],
    incidents: [],
  };
  context.mock.method(globalThis, "fetch", () => Promise.resolve(Response.json(detail)));

  deepStrictEqual(await readMonitorDetail("/monitors/7", new AbortController().signal), detail);
});

await test("should pass the monitor detail error to the query when the API returns 500", async (context) => {
  const fetchMock = context.mock.method(globalThis, "fetch", () =>
    Promise.resolve(Response.json({ detail: "Could not load monitor" }, { status: 500 })),
  );

  await rejects(readMonitorDetail("/monitors/7", new AbortController().signal), {
    message: "Could not load monitor",
  });

  strictEqual(fetchMock.mock.calls[0]?.arguments[0], "/api/monitors/7");
});
