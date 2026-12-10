import { vi } from "vitest";
import type { MonitorInput } from "./api";

type Route = object | ((input?: MonitorInput) => object | undefined);
type Call = { key: string; body: MonitorInput | undefined };
type MockedApi = { calls: Array<Call>; routes: Record<string, Route> };

function urlOf(input: RequestInfo | URL): string {
  if (typeof input === "string") {
    return input;
  }

  return input instanceof URL ? input.href : input.url;
}

function sentBody(init: RequestInit | undefined): MonitorInput | undefined {
  if (typeof init?.body !== "string" || init.body === "") {
    return undefined;
  }

  return JSON.parse(init.body);
}

function respond(answer: object | undefined): Response {
  if (answer instanceof Response) {
    return answer;
  }

  return answer === undefined
    ? new Response(null, { status: 204 })
    : new Response(JSON.stringify(answer), { status: 200 });
}

export function mockApi(routes: Record<string, Route>): MockedApi {
  const calls: Array<Call> = [];
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const key = `${init?.method ?? "GET"} ${urlOf(input)}`;
    const body = sentBody(init);
    const route = routes[key];
    calls.push({ key, body });

    if (route === undefined) {
      return new Response(JSON.stringify({ detail: `No mock for ${key}` }), { status: 500 });
    }

    return respond(typeof route === "function" ? route(body) : route);
  });

  vi.stubGlobal("fetch", fetchMock);

  return { calls, routes };
}
