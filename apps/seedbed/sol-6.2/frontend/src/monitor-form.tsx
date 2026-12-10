import { useId } from "react";
import { Activity } from "lucide-react";
import { Feedback } from "./feedback";
import { Panel } from "./panel";
import { SelectInput } from "./ui/select-input";
import { TextInput } from "./ui/text-input";
import type { MonitorFormState } from "./use-monitor-form";

type MonitorFormProps = { form: MonitorFormState; isEditing: boolean; onCancel: () => void };

export function MonitorForm({ form, isEditing, onCancel }: MonitorFormProps): React.JSX.Element {
  const { draft, isSaving, error } = form;
  const fieldId = useId();
  const submitLabel = isEditing ? "Save changes" : "Add monitor";

  return (
    <Panel title={isEditing ? "Edit monitor" : "New monitor"} icon={<Activity size={19} />}>
      <form onSubmit={form.onSubmit}>
        <label htmlFor={fieldId + "-name"}>
          Monitor name
          <TextInput
            id={fieldId + "-name"}
            autoFocus
            required
            maxLength={120}
            value={draft.name}
            onChange={(event) => form.onNameChange(event.target.value)}
            placeholder="Website"
          />
        </label>
        <label htmlFor={fieldId + "-url"}>
          URL
          <TextInput
            id={fieldId + "-url"}
            required
            type="url"
            maxLength={2083}
            value={draft.url}
            onChange={(event) => form.onUrlChange(event.target.value)}
            placeholder="https://example.com"
          />
        </label>
        <label htmlFor={fieldId + "-interval"}>
          Check interval
          <SelectInput
            id={fieldId + "-interval"}
            value={draft.interval_minutes}
            onChange={(event) => form.onIntervalChange(Number(event.target.value))}
          >
            <option value={1}>Every minute</option>
            <option value={5}>Every 5 minutes</option>
            <option value={15}>Every 15 minutes</option>
          </SelectInput>
        </label>
        <Feedback error={error} />
        <div className="actions">
          <button className="button primary" disabled={isSaving}>
            {isSaving ? "Saving…" : submitLabel}
          </button>
          <button className="button" type="button" onClick={onCancel} disabled={isSaving}>
            Cancel
          </button>
        </div>
      </form>
    </Panel>
  );
}
