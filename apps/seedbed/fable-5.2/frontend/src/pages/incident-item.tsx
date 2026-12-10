import type { ReactElement } from "react";
import type { PublicIncident } from "../api";
import { formatDateTime, formatDuration } from "../format";

type IncidentItemProps = {
  incident: PublicIncident;
};

export function IncidentItem({ incident }: IncidentItemProps): ReactElement {
  const resolvedAt = incident.resolved_at;
  const isOpen = resolvedAt === null;

  return (
    <li className="incident">
      <div>
        <strong>{incident.monitor_name}</strong>{" "}
        <span className={`badge ${isOpen ? "badge-down" : "badge-resolved"}`}>
          {isOpen ? "Ongoing" : "Resolved"}
        </span>
      </div>
      <div className="muted">
        {resolvedAt === null ? (
          <>Down since {formatDateTime(incident.started_at)}</>
        ) : (
          <>
            {formatDateTime(incident.started_at)} – {formatDateTime(resolvedAt)}
          </>
        )}{" "}
        · {formatDuration(incident.started_at, resolvedAt)}
      </div>
    </li>
  );
}
