import { Pause, Pencil, Play, Trash2 } from "lucide-react";
import { Badge } from "./badge";
import { DeleteConfirmation } from "./delete-confirmation";
import { Feedback } from "./feedback";
import { MonitorFormContainer } from "./monitor-form-container";
import type { MonitorActions } from "./use-monitor-actions";
import type { MonitorView } from "./wire-types";

type DetailActionsProps = { id?: string; monitor: MonitorView; actions: MonitorActions };

export function DetailActions({ id, monitor, actions }: DetailActionsProps): React.JSX.Element {
  const { isEditing, isConfirming, isWorking, actionError } = actions;
  const isLocked = isWorking || isEditing || isConfirming;
  const ActivityIcon = monitor.active ? Pause : Play;

  return (
    <>
      <div className="intro detail">
        <div className="title-with-status">
          <h1>{monitor.name}</h1>
          <Badge status={monitor.status} />
        </div>
        <p className="endpoint">
          {monitor.url} <span>·</span> Every {monitor.interval_minutes} min
        </p>
        <div className="actions">
          <button className="button" disabled={isLocked} onClick={actions.onEdit}>
            <Pencil size={16} /> Edit
          </button>
          <button
            className="button"
            disabled={isLocked}
            onClick={() => actions.onToggleActivity(monitor.active)}
          >
            <ActivityIcon size={16} />
            {monitor.active ? "Pause" : "Resume"}
          </button>
          <button className="button danger" disabled={isLocked} onClick={actions.onConfirm}>
            <Trash2 size={16} /> Delete
          </button>
        </div>
      </div>
      <Feedback error={actionError} />
      {isConfirming && (
        <DeleteConfirmation
          isWorking={isWorking}
          onDelete={actions.onDelete}
          onCancel={actions.onCancelDelete}
        />
      )}
      {isEditing && (
        <MonitorFormContainer
          key={id}
          initialMonitor={monitor}
          onCancel={actions.onCancelEdit}
          onSave={actions.onSave}
        />
      )}
    </>
  );
}
