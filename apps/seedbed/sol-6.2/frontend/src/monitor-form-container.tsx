import type { MonitorDraft } from "./monitor-api";
import { MonitorForm } from "./monitor-form";
import { useMonitorForm } from "./use-monitor-form";
import type { MonitorView } from "./wire-types";

type MonitorFormContainerProps = {
  initialMonitor?: MonitorView;
  onSave: (payload: MonitorDraft) => Promise<void>;
  onCancel: () => void;
};

export function MonitorFormContainer({
  initialMonitor,
  onSave,
  onCancel,
}: MonitorFormContainerProps): React.JSX.Element {
  const form = useMonitorForm(initialMonitor, onSave);
  const isEditing = initialMonitor !== undefined;

  return <MonitorForm form={form} isEditing={isEditing} onCancel={onCancel} />;
}
