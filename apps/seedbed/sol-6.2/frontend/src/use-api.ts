import { useEffect, useState } from "react";
import { api, fallbackErrorMessage } from "./api";

type QueryState<Result> = { path: string; data?: Result; error?: string };

export function useApi<Result>(path: string) {
  const [state, setState] = useState<QueryState<Result>>();
  const [request, setRequest] = useState({ path });

  if (request.path !== path) {
    setRequest({ path });
  }

  useEffect(() => {
    const queryPath = request.path;
    const controller = new AbortController();
    let inFlight = false;

    function receive(data: Result | undefined) {
      if (!controller.signal.aborted) {
        setState({ path: queryPath, data });
      }
    }

    function fail(error: string) {
      if (controller.signal.aborted) {
        return;
      }

      setState((current) => ({
        path: queryPath,
        data: current?.path === queryPath ? current.data : undefined,
        error,
      }));
    }

    async function load() {
      if (inFlight) {
        return;
      }

      inFlight = true;

      try {
        const data = await api<Result>(queryPath, { signal: controller.signal });
        receive(data);
      } catch (error) {
        fail(error instanceof Error ? error.message : fallbackErrorMessage);
      } finally {
        inFlight = false;
      }
    }

    void load();
    const timer = window.setInterval(load, 15_000);

    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [request]);

  return {
    ...(state?.path === path ? state : {}),
    refresh: () => setRequest((current) => ({ path: current.path })),
  };
}
