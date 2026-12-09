import { FormEvent, useState } from "react";
import { INTERVALS, type Interval, type MonitorInput } from "../api";

interface Props {
  initial?: MonitorInput;
  submitLabel: string;
  onSubmit: (input: MonitorInput) => Promise<void>;
  onCancel?: () => void;
}

export function MonitorForm({ initial, submitLabel, onSubmit, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? "");
  const [url, setUrl] = useState(initial?.url ?? "");
  const [interval, setInterval] = useState<Interval>(initial?.interval_minutes ?? 5);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSubmit({ name: name.trim(), url: url.trim(), interval_minutes: interval });
      if (!initial) {
        setName("");
        setUrl("");
        setInterval(5);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="monitor-form" onSubmit={handleSubmit}>
      <label>
        Name
        <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} />
      </label>
      <label>
        URL
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com/health"
          required
          maxLength={2048}
        />
      </label>
      <label>
        Check every
        <select value={interval} onChange={(e) => setInterval(Number(e.target.value) as Interval)}>
          {INTERVALS.map((minutes) => (
            <option key={minutes} value={minutes}>
              {minutes} {minutes === 1 ? "minute" : "minutes"}
            </option>
          ))}
        </select>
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
