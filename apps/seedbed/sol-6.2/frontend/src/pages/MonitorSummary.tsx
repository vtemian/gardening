import { Pause, Pencil, Play, Trash2 } from "lucide-react";
import { Badge } from "../Badge";
import type { MonitorView } from "../generated/wire-types";

export function MonitorSummary({
  monitor,
  disabled,
  onEdit,
  onToggle,
  onDelete,
}: {
  monitor: MonitorView;
  disabled: boolean;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="intro detail">
      <div className="title-with-status">
        <h1>{monitor.name}</h1>
        <Badge status={monitor.status} />
      </div>
      <p className="endpoint">
        {monitor.url} <span>·</span> Every {monitor.interval_minutes} min
      </p>
      <div className="actions">
        <button className="button" disabled={disabled} onClick={onEdit}>
          <Pencil size={16} /> Edit
        </button>
        <button className="button" disabled={disabled} onClick={onToggle}>
          {monitor.active ? <Pause size={16} /> : <Play size={16} />}
          {monitor.active ? "Pause" : "Resume"}
        </button>
        <button className="button danger" disabled={disabled} onClick={onDelete}>
          <Trash2 size={16} /> Delete
        </button>
      </div>
    </div>
  );
}
