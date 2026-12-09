import { api, type PublicIncident } from "../api";
import { StatusBadge } from "../components/StatusBadge";
import { OVERALL_LABELS, formatDateTime, formatDuration, formatUptime } from "../format";
import { usePolling } from "../usePolling";

const REFRESH_MS = 30_000;

function IncidentItem({ incident }: { incident: PublicIncident }) {
  const open = incident.resolved_at === null;
  return (
    <li className="incident">
      <div>
        <strong>{incident.monitor_name}</strong>{" "}
        <span className={`badge ${open ? "badge-down" : "badge-resolved"}`}>
          {open ? "Ongoing" : "Resolved"}
        </span>
      </div>
      <div className="muted">
        {open ? (
          <>Down since {formatDateTime(incident.started_at)}</>
        ) : (
          <>
            {formatDateTime(incident.started_at)} – {formatDateTime(incident.resolved_at!)}
          </>
        )}{" "}
        · {formatDuration(incident.started_at, incident.resolved_at)}
      </div>
    </li>
  );
}

export function StatusPage() {
  const { data, error } = usePolling(api.status, REFRESH_MS);

  if (!data) {
    return error ? (
      <p className="error" role="alert">
        Could not load the status: {error}
      </p>
    ) : (
      <p className="muted">Loading…</p>
    );
  }

  return (
    <>
      {error && (
        <p className="error" role="alert">
          Could not refresh the status: {error}
        </p>
      )}
      <div className={`overall overall-${data.overall}`} role="status">
        <h1>{OVERALL_LABELS[data.overall]}</h1>
        <span>Updated {formatDateTime(data.generated_at)}</span>
      </div>

      {data.open_incidents.length > 0 && (
        <section>
          <h2>Open incidents</h2>
          <ul className="card list">
            {data.open_incidents.map((incident) => (
              <IncidentItem key={incident.id} incident={incident} />
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>Services</h2>
        {data.monitors.length === 0 ? (
          <p className="muted">No services yet.</p>
        ) : (
          <ul className="card list">
            {data.monitors.map((monitor) => (
              <li key={monitor.id} className="service">
                <span className="service-name">{monitor.name}</span>
                <span className="muted" title="Uptime over the last 24 hours">
                  {formatUptime(monitor.uptime_24h)} uptime (24 h)
                </span>
                <StatusBadge status={monitor.status} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2>Incidents in the last 7 days</h2>
        {data.recent_incidents.length === 0 ? (
          <p className="muted">No incidents in the last 7 days.</p>
        ) : (
          <ul className="card list">
            {data.recent_incidents.map((incident) => (
              <IncidentItem key={incident.id} incident={incident} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
