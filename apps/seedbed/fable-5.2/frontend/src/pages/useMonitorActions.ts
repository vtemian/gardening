import { useState } from "react";
import { api } from "../api";
import { attempt } from "../attempt";

export function useMonitorActions(reload: () => Promise<void>) {
  const [actionError, setActionError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>) {
    setActionError(null);
    const outcome = await attempt(action);

    if (!outcome.ok) {
      setActionError(outcome.message);
    }

    await reload();
  }

  function pause(id: number) {
    return run(() => api.pauseMonitor(id));
  }

  function resume(id: number) {
    return run(() => api.resumeMonitor(id));
  }

  return { actionError, setActionError, run, pause, resume };
}
