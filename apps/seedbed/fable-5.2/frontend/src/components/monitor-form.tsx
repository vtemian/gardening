import type { FormEvent, ReactElement } from "react";
import { INTERVALS, type MonitorInput } from "../api";
import { SelectField } from "../ui/select-field";
import { TextField } from "../ui/text-field";

const INTERVAL_OPTIONS = INTERVALS.map((minutes) => ({
  value: minutes,
  label: `${minutes} ${minutes === 1 ? "minute" : "minutes"}`,
}));

type MonitorFormProps = {
  draft: MonitorInput;
  submitLabel: string;
  error: string | null;
  isSaving: boolean;
  onChange: (change: Partial<MonitorInput>) => void;
  onSubmit: (event: FormEvent) => void;
  onCancel?: () => void;
};

export function MonitorForm({
  draft,
  submitLabel,
  error,
  isSaving,
  onChange,
  onSubmit,
  onCancel,
}: MonitorFormProps): ReactElement {
  return (
    <form className="monitor-form" onSubmit={onSubmit}>
      <TextField
        label="Name"
        value={draft.name}
        onValueChange={(name) => onChange({ name })}
        required
        maxLength={100}
      />
      <TextField
        label="URL"
        type="url"
        value={draft.url}
        onValueChange={(url) => onChange({ url })}
        placeholder="https://example.com/health"
        required
        maxLength={2048}
      />
      <SelectField
        label="Check every"
        value={draft.interval_minutes}
        options={INTERVAL_OPTIONS}
        onValueChange={(minutes) => onChange({ interval_minutes: minutes })}
      />
      <div className="form-actions">
        <button type="submit" className="primary" disabled={isSaving}>
          {isSaving ? "Saving…" : submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={isSaving}>
            Cancel
          </button>
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
