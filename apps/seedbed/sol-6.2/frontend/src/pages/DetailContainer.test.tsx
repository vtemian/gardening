import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { api } from "../api";
import { DetailPage } from "./DetailPage";

test("monitor detail keeps its back link when the API fails", async ({ mock }) => {
  const fetch = mock.method(globalThis, "fetch", () => new Response("Bad gateway", { status: 502 }));

  await assert.rejects(api("/monitors/17"), (error: Error) => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DetailPage error={error.message} />
      </MemoryRouter>,
    );
    assert.match(html, /role="alert">Request failed \(502\)/);
    assert.match(html, /href="\/admin"/);
    assert.doesNotMatch(html, /Loading/);

    return true;
  });
  assert.equal(fetch.mock.calls[0]?.arguments[0], "/api/monitors/17");
});
