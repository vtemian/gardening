import { rejects, strictEqual } from "node:assert/strict";
import { test } from "node:test";
import { readPublicStatus } from "./monitor-api.ts";

await test("should pass the service status error to the query when the API returns 503", async (context) => {
  const fetchMock = context.mock.method(globalThis, "fetch", () =>
    Promise.resolve(Response.json({ detail: "Status temporarily unavailable" }, { status: 503 })),
  );

  await rejects(readPublicStatus("/status", new AbortController().signal), {
    message: "Status temporarily unavailable",
  });

  strictEqual(fetchMock.mock.calls[0]?.arguments[0], "/api/status");
});
