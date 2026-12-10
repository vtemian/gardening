import type { ReactElement } from "react";
import type { Incident } from "../api";
import { formatDateTime, formatDuration } from "../format";

type IncidentHistoryProps = {
  incidents: Array<Incident>;
};

export function IncidentHistory({ incidents }: IncidentHistoryProps): ReactElement {
  return (
    <section>
      <h2>Incident history</h2>
      {incidents.length === 0 ? (
        <p className="muted">No incidents.</p>
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Started</th>
                <th>Resolved</th>
                <th>Duration</th>
              </tr>
            </thead>
            <tbody>
              {incidents.map((incident) => (
                <tr key={incident.id}>
                  <td>{formatDateTime(incident.started_at)}</td>
                  <td>
                    {incident.resolved_at ? (
                      formatDateTime(incident.resolved_at)
                    ) : (
                      <span className="badge badge-down">Ongoing</span>
                    )}
                  </td>
                  <td>{formatDuration(incident.started_at, incident.resolved_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
