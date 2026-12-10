import type { ReactElement } from "react";
import type { Monitor } from "../api";
import { MonitorRow } from "./monitor-row";

type MonitorListProps = {
  monitors: Array<Monitor> | null;
  error: string | null;
  onPause: (monitor: Monitor) => void;
  onResume: (monitor: Monitor) => void;
  onDelete: (monitor: Monitor) => void;
};

export function MonitorList({
  monitors,
  error,
  onPause,
  onResume,
  onDelete,
}: MonitorListProps): ReactElement | null {
  if (monitors === null) {
    return error ? null : <p className="muted">Loading…</p>;
  }

  if (monitors.length === 0) {
    return <p className="muted">No monitors yet. Add the first one below.</p>;
  }

  return (
    <div className="card table-wrap">
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>URL</th>
            <th>Interval</th>
            <th>Status</th>
            <th>Uptime (24 h)</th>
            <th>Last check</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {monitors.map((monitor) => (
            <MonitorRow
              key={monitor.id}
              monitor={monitor}
              onPause={onPause}
              onResume={onResume}
              onDelete={onDelete}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
