import { useState } from "react";
import { api, type Monitor } from "../api";
import { attempt } from "../attempt";

type MonitorActions = {
  actionError: string | null;
  setActionError: (message: string | null) => void;
  run: (action: () => Promise<unknown>) => Promise<void>;
  handlePause: (monitor: Monitor) => void;
  handleResume: (monitor: Monitor) => void;
};

export function useMonitorActions(reload: () => Promise<void>): MonitorActions {
  const [actionError, setActionError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>): Promise<void> {
    setActionError(null);
    const outcome = await attempt(action);

    if (outcome.failure !== null) {
      setActionError(outcome.failure);
    }

    await reload();
  }

  function handlePause(monitor: Monitor): void {
    void run(() => api.pauseMonitor(monitor.id));
  }

  function handleResume(monitor: Monitor): void {
    void run(() => api.resumeMonitor(monitor.id));
  }

  return { actionError, setActionError, run, handlePause, handleResume };
}
