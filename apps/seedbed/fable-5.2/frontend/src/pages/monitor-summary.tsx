import type { ReactElement } from "react";
import type { Monitor } from "../api";
import { formatDateTime, formatUptime } from "../format";

type MonitorSummaryProps = {
  monitor: Monitor;
  onEdit: () => void;
  onPause: (monitor: Monitor) => void;
  onResume: (monitor: Monitor) => void;
  onDelete: (monitor: Monitor) => void;
};

export function MonitorSummary({
  monitor,
  onEdit,
  onPause,
  onResume,
  onDelete,
}: MonitorSummaryProps): ReactElement {
  return (
    <>
      <dl className="facts">
        <dt>URL</dt>
        <dd className="url">{monitor.url}</dd>
        <dt>Check interval</dt>
        <dd>
          {monitor.interval_minutes} {monitor.interval_minutes === 1 ? "minute" : "minutes"}
        </dd>
        <dt>Uptime (24 h)</dt>
        <dd>{formatUptime(monitor.uptime_24h)}</dd>
        <dt>Last check</dt>
        <dd>{monitor.last_checked_at ? formatDateTime(monitor.last_checked_at) : "–"}</dd>
      </dl>
      <div className="form-actions">
        <button onClick={onEdit}>Edit</button>
        {monitor.paused ? (
          <button onClick={() => onResume(monitor)}>Resume</button>
        ) : (
          <button onClick={() => onPause(monitor)}>Pause</button>
        )}
        <button className="danger" onClick={() => onDelete(monitor)}>
          Delete
        </button>
      </div>
    </>
  );
}
