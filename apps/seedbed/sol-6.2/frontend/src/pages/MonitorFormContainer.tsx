import type { FormEvent } from "react";
import { useState } from "react";
import type { MonitorView } from "../generated/wire-types";
import { MonitorForm } from "./MonitorForm";
import { useMonitorSave } from "./use-monitor-save";
import type { MonitorDraft } from "./monitor-draft";

export function MonitorFormContainer({
  monitor,
  onSave,
  onCancel,
}: {
  monitor?: MonitorView;
  onSave: (payload: MonitorDraft) => Promise<void>;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<MonitorDraft>({
    name: monitor?.name ?? "",
    url: monitor?.url ?? "",
    interval_minutes: monitor?.interval_minutes ?? 1,
  });
  const { saving, error, save } = useMonitorSave(onSave);
  const onSubmit = (event: FormEvent) => save(event, draft);

  return (
    <MonitorForm
      editing={Boolean(monitor)}
      draft={draft}
      onChange={setDraft}
      saving={saving}
      error={error}
      onSubmit={onSubmit}
      onCancel={onCancel}
    />
  );
}
