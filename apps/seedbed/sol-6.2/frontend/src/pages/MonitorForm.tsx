import { Activity } from "lucide-react";
import type { ChangeEvent, FormEvent } from "react";
import { Feedback } from "../ui/Feedback";
import { Panel } from "../ui/Panel";
import { Select } from "../ui/Select";
import { TextInput } from "../ui/TextInput";
import type { MonitorInput } from "../generated/wire-types";
import type { MonitorDraft } from "./monitor-draft";

const intervals: { value: MonitorInput["interval_minutes"]; label: string }[] = [
  { value: 1, label: "Every minute" },
  { value: 5, label: "Every 5 minutes" },
  { value: 15, label: "Every 15 minutes" },
];

export function MonitorForm({
  editing,
  draft,
  onChange,
  saving,
  error,
  onSubmit,
  onCancel,
}: {
  editing: boolean;
  draft: MonitorDraft;
  onChange: (draft: MonitorDraft) => void;
  saving: boolean;
  error?: string;
  onSubmit: (event: FormEvent) => void;
  onCancel: () => void;
}) {
  const saveLabel = editing ? "Save changes" : "Add monitor";

  function changeInterval(event: ChangeEvent<HTMLSelectElement>) {
    const interval = intervals[event.currentTarget.selectedIndex];

    if (interval) {
      onChange({ ...draft, interval_minutes: interval.value });
    }
  }

  return (
    <Panel title={editing ? "Edit monitor" : "New monitor"} icon={<Activity size={19} />}>
      <form onSubmit={onSubmit}>
        <label>
          Monitor name
          <TextInput
            autoFocus
            required
            maxLength={120}
            value={draft.name}
            onChange={(event) => onChange({ ...draft, name: event.target.value })}
            placeholder="Website"
          />
        </label>
        <label>
          URL
          <TextInput
            required
            type="url"
            maxLength={2083}
            value={draft.url}
            onChange={(event) => onChange({ ...draft, url: event.target.value })}
            placeholder="https://example.com"
          />
        </label>
        <label>
          Check interval
          <Select value={draft.interval_minutes} onChange={changeInterval}>
            {intervals.map((interval) => (
              <option key={interval.value} value={interval.value}>
                {interval.label}
              </option>
            ))}
          </Select>
        </label>
        <Feedback error={error} />
        <div className="actions">
          <button className="button primary" disabled={saving}>
            {saving ? "Saving…" : saveLabel}
          </button>
          <button className="button" type="button" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        </div>
      </form>
    </Panel>
  );
}
