import { api, type Monitor, type MonitorInput } from "../api";
import { useMonitorActions } from "./useMonitorActions";

export type AdminActions = ReturnType<typeof useAdminActions>;

export function useAdminActions(reload: () => Promise<void>) {
  const { actionError, run, pause, resume } = useMonitorActions(reload);

  function remove(monitor: Monitor) {
    if (window.confirm(`Delete "${monitor.name}" with its checks and incident history?`)) {
      run(() => api.deleteMonitor(monitor.id));
    }
  }

  async function create(input: MonitorInput) {
    await api.createMonitor(input);
    await reload();
  }

  return { actionError, pause, resume, remove, create };
}
