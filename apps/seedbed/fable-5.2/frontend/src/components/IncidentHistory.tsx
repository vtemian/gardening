import type { Incident } from "../api";
import { formatDuration } from "../format";
import { DateTime } from "./DateTime";

export function IncidentHistory({ incidents }: { incidents: Incident[] }) {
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
                  <td>
                    <DateTime iso={incident.started_at} />
                  </td>
                  <td>
                    {incident.resolved_at ? (
                      <DateTime iso={incident.resolved_at} />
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
