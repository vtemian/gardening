import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { api } from "../api";
import { AdminPage } from "./AdminPage";

test("admin shows an API error loading its monitor list", async ({ mock }) => {
  const fetch = mock.method(globalThis, "fetch", () =>
    Response.json({ detail: "Monitors unavailable" }, { status: 500 }),
  );

  await assert.rejects(api("/monitors"), (error: Error) => {
    const html = renderToStaticMarkup(<AdminPage error={error.message} form={null} onAdd={() => {}} />);
    assert.match(html, /role="alert">Monitors unavailable/);
    assert.doesNotMatch(html, /Loading/);

    return true;
  });
  assert.equal(fetch.mock.calls[0]?.arguments[0], "/api/monitors");
});
