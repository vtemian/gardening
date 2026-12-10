import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import type { Monitor } from "../api";
import { StatusBadge } from "../components/status-badge";
import { formatDateTime, formatUptime } from "../format";

type MonitorRowProps = {
  monitor: Monitor;
  onPause: (monitor: Monitor) => void;
  onResume: (monitor: Monitor) => void;
  onDelete: (monitor: Monitor) => void;
};

export function MonitorRow({ monitor, onPause, onResume, onDelete }: MonitorRowProps): ReactElement {
  return (
    <tr>
      <td>
        <Link to={`/admin/monitors/${monitor.id}`}>{monitor.name}</Link>
      </td>
      <td className="url">{monitor.url}</td>
      <td>{monitor.interval_minutes} min</td>
      <td>
        <StatusBadge status={monitor.status} />
      </td>
      <td>{formatUptime(monitor.uptime_24h)}</td>
      <td>{monitor.last_checked_at ? formatDateTime(monitor.last_checked_at) : "–"}</td>
      <td className="actions">
        {monitor.paused ? (
          <button onClick={() => onResume(monitor)}>Resume</button>
        ) : (
          <button onClick={() => onPause(monitor)}>Pause</button>
        )}
        <Link className="button" to={`/admin/monitors/${monitor.id}`}>
          Edit
        </Link>
        <button className="danger" onClick={() => onDelete(monitor)}>
          Delete
        </button>
      </td>
    </tr>
  );
}
