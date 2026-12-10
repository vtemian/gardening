import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createMonitor } from "./monitor-api";
import type { MonitorDraft } from "./monitor-api";

export type AddMonitor = {
  isAdding: boolean;
  onAdd: () => void;
  onCancel: () => void;
  onSave: (payload: MonitorDraft) => Promise<void>;
};

export function useAddMonitor(): AddMonitor {
  const [isAdding, setIsAdding] = useState(false);
  const navigate = useNavigate();

  async function onSave(payload: MonitorDraft): Promise<void> {
    const monitor = await createMonitor(payload);
    void navigate(`/admin/monitors/${monitor.id}`);
  }

  return { isAdding, onAdd: () => setIsAdding(true), onCancel: () => setIsAdding(false), onSave };
}
