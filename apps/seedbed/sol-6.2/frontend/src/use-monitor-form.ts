import { useState } from "react";
import type { FormEvent } from "react";
import { unexpectedError } from "./api";
import type { MonitorDraft } from "./monitor-api";
import type { MonitorView } from "./wire-types";

export type MonitorFormState = {
  draft: MonitorDraft;
  error?: string;
  isSaving: boolean;
  onNameChange: (name: string) => void;
  onUrlChange: (url: string) => void;
  onIntervalChange: (interval: number) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

export function useMonitorForm(
  initialMonitor: MonitorView | undefined,
  onSave: (payload: MonitorDraft) => Promise<void>,
): MonitorFormState {
  const [draft, setDraft] = useState<MonitorDraft>({
    name: initialMonitor?.name ?? "",
    url: initialMonitor?.url ?? "",
    interval_minutes: initialMonitor?.interval_minutes ?? 1,
  });
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string>();

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(undefined);
    setIsSaving(true);

    try {
      await onSave(draft);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : unexpectedError);
      setIsSaving(false);
    }
  }

  return {
    draft,
    isSaving,
    error,
    onNameChange: (name) => setDraft((current) => ({ ...current, name })),
    onUrlChange: (url) => setDraft((current) => ({ ...current, url })),
    onIntervalChange: (interval_minutes) => setDraft((current) => ({ ...current, interval_minutes })),
    onSubmit: (event) => void submit(event),
  };
}
