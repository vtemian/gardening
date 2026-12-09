import { Link } from "react-router-dom";
import type { Monitor } from "../api";
import { formatUptime } from "../format";
import { DateTime } from "./DateTime";
import { StatusBadge } from "./StatusBadge";

type Props = {
  monitor: Monitor;
  onPause: (id: number) => void;
  onResume: (id: number) => void;
  onRemove: (monitor: Monitor) => void;
};

export function MonitorRow({ monitor, onPause, onResume, onRemove }: Props) {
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
      <td>{monitor.last_checked_at ? <DateTime iso={monitor.last_checked_at} /> : "–"}</td>
      <td className="actions">
        {monitor.paused ? (
          <button onClick={() => onResume(monitor.id)}>Resume</button>
        ) : (
          <button onClick={() => onPause(monitor.id)}>Pause</button>
        )}
        <Link className="button" to={`/admin/monitors/${monitor.id}`}>
          Edit
        </Link>
        <button className="danger" onClick={() => onRemove(monitor)}>
          Delete
        </button>
      </td>
    </tr>
  );
}
