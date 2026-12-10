import { useState } from "react";
import { request, unexpectedError } from "./api";
import { setMonitorActivity, updateMonitor } from "./monitor-api";
import type { MonitorDraft } from "./monitor-api";

export type MonitorActions = {
  isEditing: boolean;
  isConfirming: boolean;
  isWorking: boolean;
  actionError?: string;
  onEdit: () => void;
  onCancelEdit: () => void;
  onConfirm: () => void;
  onCancelDelete: () => void;
  onToggleActivity: (isActive: boolean) => void;
  onDelete: () => void;
  onSave: (payload: MonitorDraft) => Promise<void>;
};

export function useMonitorActions(path: string, refresh: () => void, onDeleted: () => void): MonitorActions {
  const [isEditing, setIsEditing] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [actionError, setActionError] = useState<string>();

  async function act(action: () => Promise<void>): Promise<void> {
    setIsWorking(true);
    setActionError(undefined);

    try {
      await action();
    } catch (failure) {
      setActionError(failure instanceof Error ? failure.message : unexpectedError);
    } finally {
      setIsWorking(false);
    }
  }

  return {
    isEditing,
    isConfirming,
    isWorking,
    actionError,
    onEdit: () => setIsEditing(true),
    onCancelEdit: () => setIsEditing(false),
    onConfirm: () => setIsConfirming(true),
    onCancelDelete: () => setIsConfirming(false),
    onToggleActivity: (isActive) =>
      void act(async () => {
        await setMonitorActivity(path, !isActive);
        refresh();
      }),
    onDelete: () =>
      void act(async () => {
        await request(path, { method: "DELETE" });
        onDeleted();
      }),
    onSave: async (payload) => {
      await updateMonitor(path, payload);
      setIsEditing(false);
      refresh();
    },
  };
}
