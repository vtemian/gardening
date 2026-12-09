import type { PublicIncident } from "../api";
import { IncidentItem } from "./IncidentItem";

export function IncidentList({ incidents }: { incidents: PublicIncident[] }) {
  return (
    <ul className="card list">
      {incidents.map((incident) => (
        <IncidentItem key={incident.id} incident={incident} />
      ))}
    </ul>
  );
}
