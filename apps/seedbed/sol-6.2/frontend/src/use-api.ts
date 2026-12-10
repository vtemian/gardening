import { useEffect, useState } from "react";
import { unexpectedError } from "./api";

export type ApiQuery<TResponse> = {
  data?: TResponse;
  error?: string;
  refresh: () => void;
};

type QuerySnapshot<TResponse> = {
  path: string;
  data?: TResponse;
  error?: string;
};

export function useApi<TResponse>(
  path: string,
  read: (path: string, signal: AbortSignal) => Promise<TResponse>,
): ApiQuery<TResponse> {
  const [snapshot, setSnapshot] = useState<QuerySnapshot<TResponse>>();
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let isInFlight = false;

    function acceptSnapshot(data: TResponse): void {
      if (signal.aborted) {
        return;
      }

      setSnapshot({ path, data });
    }

    function acceptFailure(error: string): void {
      if (signal.aborted) {
        return;
      }

      setSnapshot((current) => ({ path, data: current?.path === path ? current.data : undefined, error }));
    }

    async function poll() {
      if (isInFlight) {
        return;
      }

      isInFlight = true;

      try {
        acceptSnapshot(await read(path, signal));
      } catch (failure) {
        acceptFailure(failure instanceof Error ? failure.message : unexpectedError);
      } finally {
        isInFlight = false;
      }
    }

    void poll();
    const timer = window.setInterval(() => void poll(), 15_000);

    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [path, read, revision]);

  const current = snapshot?.path === path ? snapshot : {};

  return { ...current, refresh: () => setRevision((value) => value + 1) };
}
