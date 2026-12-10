import type { ReactElement } from "react";
import type { PublicIncident } from "../api";
import { IncidentItem } from "./incident-item";

type IncidentListProps = {
  incidents: Array<PublicIncident>;
};

export function IncidentList({ incidents }: IncidentListProps): ReactElement {
  return (
    <ul className="card list">
      {incidents.map((incident) => (
        <IncidentItem key={incident.id} incident={incident} />
      ))}
    </ul>
  );
}
