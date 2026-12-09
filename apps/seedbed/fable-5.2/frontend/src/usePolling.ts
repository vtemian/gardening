import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { attempt } from "./attempt";

type Polled<T> = {
  data: T | null;
  error: string | null;
  reload: () => Promise<void>;
};

export function usePolling<T>(load: () => Promise<T>, intervalMs: number): Polled<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latestLoad = useRef(load);
  const latestRequest = useRef(0);

  useLayoutEffect(() => {
    latestLoad.current = load;
  });

  const abandonPendingRequests = useCallback(() => {
    latestRequest.current += 1;
  }, []);

  const reload = useCallback(async () => {
    latestRequest.current += 1;
    const request = latestRequest.current;
    const outcome = await attempt(() => latestLoad.current());

    if (request !== latestRequest.current) {
      return;
    }

    if (!outcome.ok) {
      setError(outcome.message);

      return;
    }

    setData(outcome.value);
    setError(null);
  }, []);

  useEffect(() => {
    reload();
    const timer = setInterval(reload, intervalMs);

    return () => {
      clearInterval(timer);
      abandonPendingRequests();
    };
  }, [reload, abandonPendingRequests, intervalMs]);

  return { data, error, reload };
}
