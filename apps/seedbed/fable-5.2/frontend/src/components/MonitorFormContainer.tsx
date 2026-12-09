import type { MonitorInput } from "../api";
import { MonitorForm } from "./MonitorForm";
import { useMonitorForm } from "./useMonitorForm";

type Props = {
  initial?: MonitorInput;
  submitLabel: string;
  onSubmit: (input: MonitorInput) => Promise<void>;
  onCancel?: () => void;
};

export function MonitorFormContainer({ initial, submitLabel, onSubmit, onCancel }: Props) {
  const form = useMonitorForm(initial, onSubmit);

  return (
    <MonitorForm
      draft={form.draft}
      error={form.error}
      saving={form.saving}
      submitLabel={submitLabel}
      onChange={form.change}
      onSubmit={form.handleSubmit}
      onCancel={onCancel}
    />
  );
}
