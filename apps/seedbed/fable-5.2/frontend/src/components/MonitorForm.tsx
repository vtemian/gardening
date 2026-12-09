import type { FormEvent } from "react";
import { INTERVALS, type MonitorInput, parseInterval } from "../api";
import { Input } from "../ui/Input";
import { Select } from "../ui/Select";

type Props = {
  draft: MonitorInput;
  error: string | null;
  saving: boolean;
  submitLabel: string;
  onChange: (patch: Partial<MonitorInput>) => void;
  onSubmit: (event: FormEvent) => void;
  onCancel?: () => void;
};

export function MonitorForm({ draft, error, saving, submitLabel, onChange, onSubmit, onCancel }: Props) {
  return (
    <form className="monitor-form" onSubmit={onSubmit}>
      <label>
        Name
        <Input
          value={draft.name}
          onChange={(event) => onChange({ name: event.target.value })}
          required
          maxLength={100}
        />
      </label>
      <label>
        URL
        <Input
          type="url"
          value={draft.url}
          onChange={(event) => onChange({ url: event.target.value })}
          placeholder="https://example.com/health"
          required
          maxLength={2048}
        />
      </label>
      <label>
        Check every
        <Select
          value={draft.interval_minutes}
          onChange={(event) => onChange({ interval_minutes: parseInterval(event.target.value) })}
        >
          {INTERVALS.map((minutes) => (
            <option key={minutes} value={minutes}>
              {minutes} {minutes === 1 ? "minute" : "minutes"}
            </option>
          ))}
        </Select>
      </label>
      <div className="form-actions">
        <button type="submit" className="primary" disabled={saving}>
          {saving ? "Saving…" : submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={saving}>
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
