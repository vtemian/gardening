import { CheckCircle2, CircleAlert } from "lucide-react";
import { Empty } from "./empty";
import { formatDate } from "./format-date";
import type { IncidentView, PublicIncident } from "./wire-types";

type IncidentListProps = { incidents: Array<IncidentView | PublicIncident>; empty: string };

export function IncidentList({ incidents, empty }: IncidentListProps): React.JSX.Element {
  if (!incidents.length) {
    return <Empty>{empty}</Empty>;
  }

  return (
    <ul className="rows">
      {incidents.map((incident) => (
        <li key={incident.id} className="incident">
          <div className={`row-icon ${incident.resolved_at ? "resolved" : "ongoing"}`}>
            {incident.resolved_at ? <CheckCircle2 size={19} /> : <CircleAlert size={19} />}
          </div>
          <div className="row-content">
            <strong>{"monitor_name" in incident ? incident.monitor_name : "Service outage"}</strong>
            <span>Opened {formatDate(incident.opened_at)}</span>
            {incident.resolved_at && <span>Resolved {formatDate(incident.resolved_at)}</span>}
          </div>
          <span className={`badge ${incident.resolved_at ? "up" : "down"}`}>
            <i />
            {incident.resolved_at ? "Resolved" : "Open"}
          </span>
        </li>
      ))}
    </ul>
  );
}
