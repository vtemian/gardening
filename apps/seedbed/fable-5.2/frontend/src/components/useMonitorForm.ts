import { type FormEvent, useState } from "react";
import type { MonitorInput } from "../api";
import { attempt } from "../attempt";

const EMPTY_DRAFT: MonitorInput = { name: "", url: "", interval_minutes: 5 };

export function useMonitorForm(
  initial: MonitorInput | undefined,
  submit: (input: MonitorInput) => Promise<void>,
) {
  const start = initial ?? EMPTY_DRAFT;
  const [draft, setDraft] = useState<MonitorInput>({
    name: start.name,
    url: start.url,
    interval_minutes: start.interval_minutes,
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function change(patch: Partial<MonitorInput>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const input = {
      name: draft.name.trim(),
      url: draft.url.trim(),
      interval_minutes: draft.interval_minutes,
    };
    const outcome = await attempt(() => submit(input));

    if (outcome.ok && !initial) {
      setDraft(EMPTY_DRAFT);
    }

    if (!outcome.ok) {
      setError(outcome.message);
    }

    setSaving(false);
  }

  return { draft, error, saving, change, handleSubmit };
}
