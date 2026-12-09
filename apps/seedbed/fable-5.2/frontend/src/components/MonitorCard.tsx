import type { Monitor, MonitorInput } from "../api";
import { MonitorFacts } from "./MonitorFacts";
import { MonitorFormContainer } from "./MonitorFormContainer";

type Props = {
  monitor: Monitor;
  editing: boolean;
  pause: (id: number) => void;
  resume: (id: number) => void;
  remove: (monitor: Monitor) => void;
  save: (id: number, input: MonitorInput) => Promise<void>;
  startEditing: () => void;
  stopEditing: () => void;
};

export function MonitorCard({ monitor, editing, save, stopEditing, ...actions }: Props) {
  if (editing) {
    return (
      <MonitorFormContainer
        initial={monitor}
        submitLabel="Save changes"
        onCancel={stopEditing}
        onSubmit={(input) => save(monitor.id, input)}
      />
    );
  }

  return <MonitorFacts monitor={monitor} {...actions} />;
}
