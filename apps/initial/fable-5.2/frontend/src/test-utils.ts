import { vi } from "vitest";

type Handler = object | ((body: unknown) => unknown);

/**
 * Replace fetch with a fake API. Keys are "METHOD /api/path"; a value is the
 * JSON answer, or a function of the request body returning it.
 */
export function mockApi(routes: Record<string, Handler>) {
  const calls: { key: string; body: unknown }[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${String(input)}`;
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ key, body });
    if (!(key in routes)) {
      return new Response(JSON.stringify({ detail: `No mock for ${key}` }), { status: 500 });
    }
    const handler = routes[key];
    const result = typeof handler === "function" ? handler(body) : handler;
    if (result instanceof Response) return result;
    return result === undefined
      ? new Response(null, { status: 204 })
      : new Response(JSON.stringify(result), { status: 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, routes };
}
