import type { PublicMonitor } from "../api";
import { formatUptime } from "../format";
import { StatusBadge } from "./StatusBadge";

export function ServiceList({ monitors }: { monitors: PublicMonitor[] }) {
  if (monitors.length === 0) {
    return <p className="muted">No services yet.</p>;
  }

  return (
    <ul className="card list">
      {monitors.map((monitor) => (
        <li key={monitor.id} className="service">
          <span className="service-name">{monitor.name}</span>
          <span className="muted" title="Uptime over the last 24 hours">
            {formatUptime(monitor.uptime_24h)} uptime (24 h)
          </span>
          <StatusBadge status={monitor.status} />
        </li>
      ))}
    </ul>
  );
}
