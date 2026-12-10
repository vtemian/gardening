import { type FormEvent, useState } from "react";
import type { MonitorInput } from "../api";
import { attempt } from "../attempt";

const EMPTY_DRAFT: MonitorInput = { name: "", url: "", interval_minutes: 5 };

type MonitorFormOptions = {
  initial?: MonitorInput;
  onSubmit: (input: MonitorInput) => Promise<void>;
};

type MonitorFormState = {
  draft: MonitorInput;
  error: string | null;
  isSaving: boolean;
  handleChange: (change: Partial<MonitorInput>) => void;
  handleSubmit: (event: FormEvent) => Promise<void>;
};

function draftFrom(initial: MonitorInput | undefined): MonitorInput {
  if (!initial) {
    return EMPTY_DRAFT;
  }

  return { name: initial.name, url: initial.url, interval_minutes: initial.interval_minutes };
}

export function useMonitorForm({ initial, onSubmit }: MonitorFormOptions): MonitorFormState {
  const [draft, setDraft] = useState(() => draftFrom(initial));
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  function handleChange(change: Partial<MonitorInput>): void {
    setDraft((current) => ({ ...current, ...change }));
  }

  async function handleSubmit(event: FormEvent): Promise<void> {
    event.preventDefault();
    setIsSaving(true);
    setError(null);
    const trimmed = {
      name: draft.name.trim(),
      url: draft.url.trim(),
      interval_minutes: draft.interval_minutes,
    };
    const outcome = await attempt(() => onSubmit(trimmed));

    if (outcome.failure === null && !initial) {
      setDraft(EMPTY_DRAFT);
    }

    if (outcome.failure !== null) {
      setError(outcome.failure);
    }

    setIsSaving(false);
  }

  return { draft, error, isSaving, handleChange, handleSubmit };
}
