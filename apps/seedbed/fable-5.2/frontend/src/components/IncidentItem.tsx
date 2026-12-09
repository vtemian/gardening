import type { PublicIncident } from "../api";
import { formatDuration } from "../format";
import { DateTime } from "./DateTime";

export function IncidentItem({ incident }: { incident: PublicIncident }) {
  const resolvedAt = incident.resolved_at;

  return (
    <li className="incident">
      <div>
        <strong>{incident.monitor_name}</strong>{" "}
        <span className={`badge ${resolvedAt === null ? "badge-down" : "badge-resolved"}`}>
          {resolvedAt === null ? "Ongoing" : "Resolved"}
        </span>
      </div>
      <div className="muted">
        {resolvedAt === null ? (
          <>
            Down since <DateTime iso={incident.started_at} />
          </>
        ) : (
          <>
            <DateTime iso={incident.started_at} /> – <DateTime iso={resolvedAt} />
          </>
        )}{" "}
        · {formatDuration(incident.started_at, resolvedAt)}
      </div>
    </li>
  );
}
