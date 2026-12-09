import { useState } from "react";
import type { FormEvent } from "react";
import { fallbackErrorMessage } from "../api";
import type { MonitorDraft } from "./monitor-draft";

export function useMonitorSave(onSave: (payload: MonitorDraft) => Promise<void>) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  async function save(event: FormEvent, payload: MonitorDraft) {
    event.preventDefault();
    setError(undefined);
    setSaving(true);

    try {
      await onSave(payload);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : fallbackErrorMessage);
      setSaving(false);
    }
  }

  return { saving, error, save };
}
