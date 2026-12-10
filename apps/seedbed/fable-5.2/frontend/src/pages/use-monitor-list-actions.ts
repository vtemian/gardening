import { api, type Monitor, type MonitorInput } from "../api";
import { useMonitorActions } from "./use-monitor-actions";

type MonitorListActions = {
  actionError: string | null;
  handlePause: (monitor: Monitor) => void;
  handleResume: (monitor: Monitor) => void;
  handleDelete: (monitor: Monitor) => void;
  handleCreate: (input: MonitorInput) => Promise<void>;
};

export function useMonitorListActions(reload: () => Promise<void>): MonitorListActions {
  const { actionError, run, handlePause, handleResume } = useMonitorActions(reload);

  function handleDelete(monitor: Monitor): void {
    if (window.confirm(`Delete "${monitor.name}" with its checks and incident history?`)) {
      void run(() => api.deleteMonitor(monitor.id));
    }
  }

  async function handleCreate(input: MonitorInput): Promise<void> {
    await api.createMonitor(input);
    await reload();
  }

  return { actionError, handlePause, handleResume, handleDelete, handleCreate };
}
