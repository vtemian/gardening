import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, type Monitor, type MonitorInput } from "../api";
import { attempt } from "../attempt";
import { useMonitorActions } from "./useMonitorActions";

export type MonitorDetailActions = ReturnType<typeof useMonitorDetailActions>;

export function useMonitorDetailActions(reload: () => Promise<void>) {
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const { actionError, setActionError, pause, resume } = useMonitorActions(reload);

  async function remove(monitor: Monitor) {
    if (!window.confirm(`Delete "${monitor.name}" with its checks and incident history?`)) {
      return;
    }

    const outcome = await attempt(async () => {
      await api.deleteMonitor(monitor.id);
      navigate("/admin");
    });

    if (!outcome.ok) {
      setActionError(outcome.message);
    }
  }

  async function save(id: number, input: MonitorInput) {
    await api.updateMonitor(id, input);
    setEditing(false);
    await reload();
  }

  function startEditing() {
    setEditing(true);
  }

  function stopEditing() {
    setEditing(false);
  }

  return { actionError, editing, pause, resume, remove, save, startEditing, stopEditing };
}
