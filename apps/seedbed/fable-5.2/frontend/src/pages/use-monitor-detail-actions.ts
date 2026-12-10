import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, type Monitor, type MonitorInput } from "../api";
import { attempt } from "../attempt";
import { useMonitorActions } from "./use-monitor-actions";

type MonitorDetailActions = {
  actionError: string | null;
  isEditing: boolean;
  handleEdit: () => void;
  handleCancelEdit: () => void;
  handleUpdate: (monitor: Monitor, input: MonitorInput) => Promise<void>;
  handlePause: (monitor: Monitor) => void;
  handleResume: (monitor: Monitor) => void;
  handleDelete: (monitor: Monitor) => Promise<void>;
};

export function useMonitorDetailActions(reload: () => Promise<void>): MonitorDetailActions {
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = useState(false);
  const { actionError, setActionError, handlePause, handleResume } = useMonitorActions(reload);

  function handleEdit(): void {
    setIsEditing(true);
  }

  function handleCancelEdit(): void {
    setIsEditing(false);
  }

  async function handleUpdate(monitor: Monitor, input: MonitorInput): Promise<void> {
    await api.updateMonitor(monitor.id, input);
    setIsEditing(false);
    await reload();
  }

  async function handleDelete(monitor: Monitor): Promise<void> {
    if (!window.confirm(`Delete "${monitor.name}" with its checks and incident history?`)) {
      return;
    }

    const outcome = await attempt(async () => {
      await api.deleteMonitor(monitor.id);
      navigate("/admin");
    });

    if (outcome.failure !== null) {
      setActionError(outcome.failure);
    }
  }

  return {
    actionError,
    isEditing,
    handleEdit,
    handleCancelEdit,
    handleUpdate,
    handlePause,
    handleResume,
    handleDelete,
  };
}
