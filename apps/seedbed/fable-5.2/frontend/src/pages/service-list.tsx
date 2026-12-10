import type { ReactElement } from "react";
import type { PublicMonitor } from "../api";
import { StatusBadge } from "../components/status-badge";
import { formatUptime } from "../format";

type ServiceListProps = {
  monitors: Array<PublicMonitor>;
};

export function ServiceList({ monitors }: ServiceListProps): ReactElement {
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
