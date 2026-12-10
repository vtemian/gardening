import type { ReactElement } from "react";
import type { MonitorInput } from "../api";
import { MonitorForm } from "./monitor-form";
import { useMonitorForm } from "./use-monitor-form";

type MonitorFormContainerProps = {
  initial?: MonitorInput;
  submitLabel: string;
  onSubmit: (input: MonitorInput) => Promise<void>;
  onCancel?: () => void;
};

export function MonitorFormContainer({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: MonitorFormContainerProps): ReactElement {
  const form = useMonitorForm({ initial, onSubmit });

  return (
    <MonitorForm
      draft={form.draft}
      submitLabel={submitLabel}
      error={form.error}
      isSaving={form.isSaving}
      onChange={form.handleChange}
      onSubmit={form.handleSubmit}
      onCancel={onCancel}
    />
  );
}
