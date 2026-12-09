import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { api } from "../api";
import { PublicPage } from "./PublicPage";

test("public status shows a service-unavailable error", async ({ mock }) => {
  const fetch = mock.method(globalThis, "fetch", () => new Response(null, { status: 503 }));

  await assert.rejects(api("/status"), (error: Error) => {
    const html = renderToStaticMarkup(<PublicPage error={error.message} />);
    assert.match(html, /role="alert">Request failed \(503\)/);
    assert.doesNotMatch(html, /Loading/);

    return true;
  });
  assert.equal(fetch.mock.calls[0]?.arguments[0], "/api/status");
});
