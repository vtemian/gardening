import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { fallbackErrorMessage } from "../api";
import type { MonitorDraft } from "./monitor-draft";
import { deleteMonitor, setMonitorActive, updateMonitor } from "./monitor-actions";

export function useDetailActions(id: string | undefined, refresh: () => void) {
  const [dialog, setDialog] = useState<"edit" | "delete">();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string>();
  const navigate = useNavigate();

  async function act(action: () => Promise<void>) {
    setWorking(true);
    setError(undefined);

    try {
      await action();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : fallbackErrorMessage);
    } finally {
      setWorking(false);
    }
  }

  return {
    dialog,
    setDialog,
    working,
    error,
    pauseOrResume: (active: boolean) =>
      act(async () => {
        await setMonitorActive(id, !active);
        refresh();
      }),
    remove: () => act(() => deleteMonitor(id, navigate)),
    save: async (payload: MonitorDraft) => {
      await updateMonitor(id, payload);
      setDialog(undefined);
      refresh();
    },
  };
}
