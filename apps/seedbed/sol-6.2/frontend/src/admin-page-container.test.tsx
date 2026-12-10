import { rejects, strictEqual } from "node:assert/strict";
import { test } from "node:test";
import { readMonitors } from "./monitor-api.ts";

await test("should pass the monitor list error to the query when the API returns 502", async (context) => {
  const fetchMock = context.mock.method(globalThis, "fetch", () =>
    Promise.resolve(new Response("Bad gateway", { status: 502 })),
  );

  await rejects(readMonitors("/monitors", new AbortController().signal), { message: "Request failed (502)" });

  strictEqual(fetchMock.mock.calls[0]?.arguments[0], "/api/monitors");
});
