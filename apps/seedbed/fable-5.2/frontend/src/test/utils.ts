import { vi } from "vitest";

type Handler = object | ((body: unknown) => unknown);
type RecordedCall = { key: string; body: unknown };

function responseFor(result: unknown): Response {
  if (result instanceof Response) {
    return result;
  }

  return result === undefined
    ? new Response(null, { status: 204 })
    : new Response(JSON.stringify(result), { status: 200 });
}

export function mockApi(answersByMethodAndPath: Record<string, Handler>) {
  const calls: RecordedCall[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${String(input)}`;
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    const handler = answersByMethodAndPath[key];

    calls.push({ key, body });

    if (!(key in answersByMethodAndPath)) {
      return new Response(JSON.stringify({ detail: `No mock for ${key}` }), { status: 500 });
    }

    return responseFor(typeof handler === "function" ? handler(body) : handler);
  });

  vi.stubGlobal("fetch", fetchMock);

  return { calls, routes: answersByMethodAndPath };
}
