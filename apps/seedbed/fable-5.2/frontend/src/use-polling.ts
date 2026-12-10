import { useCallback, useEffect, useRef, useState } from "react";
import { attempt } from "./attempt";

type Polled<TResult> = {
  data: TResult | null;
  error: string | null;
  reload: () => Promise<void>;
};

export function usePolling<TResult>(load: () => Promise<TResult>, intervalMs: number): Polled<TResult> {
  const [data, setData] = useState<TResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loadRef = useRef(load);
  const generation = useRef(0);

  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  const reload = useCallback(async () => {
    generation.current += 1;
    const mine = generation.current;
    const outcome = await attempt(loadRef.current);
    const isOvertakenOrUnmounted = mine !== generation.current;

    if (isOvertakenOrUnmounted) {
      return;
    }

    if (outcome.failure === null) {
      setData(outcome.value);
    }

    setError(outcome.failure);
  }, []);

  useEffect(() => {
    void reload();
    const timer = setInterval(reload, intervalMs);

    return () => {
      clearInterval(timer);
      generation.current += 1;
    };
  }, [reload, intervalMs]);

  return { data, error, reload };
}
