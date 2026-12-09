import { useCallback, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { MonitorForm } from "../components/MonitorForm";
import { StatusBadge } from "../components/StatusBadge";
import { formatDateTime, formatDuration, formatUptime } from "../format";
import { usePolling } from "../usePolling";

const REFRESH_MS = 15_000;

export function MonitorDetailPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(
    async () => {
      const [monitor, checks, incidents] = await Promise.all([
        api.getMonitor(id),
        api.listChecks(id),
        api.listIncidents(id),
      ]);
      return { monitor, checks, incidents };
    },
    [id],
  );
  const { data, error, reload } = usePolling(load, REFRESH_MS);

  async function run(action: () => Promise<unknown>) {
    setActionError(null);
    try {
      await action();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    }
    await reload();
  }

  if (!data) {
    return (
      <>
        <p>
          <Link to="/admin">← All monitors</Link>
        </p>
        {error ? (
          <p className="error" role="alert">
            Could not load the monitor: {error}
          </p>
        ) : (
          <p className="muted">Loading…</p>
        )}
      </>
    );
  }

  const { monitor, checks, incidents } = data;

  async function remove() {
    if (!window.confirm(`Delete "${monitor.name}" with its checks and incident history?`)) return;
    try {
      await api.deleteMonitor(monitor.id);
      navigate("/admin");
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <>
      <p>
        <Link to="/admin">← All monitors</Link>
      </p>
      <div className="title-row">
        <h1>{monitor.name}</h1>
        <StatusBadge status={monitor.status} />
      </div>
      {(error || actionError) && (
        <p className="error" role="alert">
          {actionError ?? `Could not refresh: ${error}`}
        </p>
      )}

      <div className="card padded">
        {editing ? (
          <MonitorForm
            initial={monitor}
            submitLabel="Save changes"
            onCancel={() => setEditing(false)}
            onSubmit={async (input) => {
              await api.updateMonitor(monitor.id, input);
              setEditing(false);
              await reload();
            }}
          />
        ) : (
          <>
            <dl className="facts">
              <dt>URL</dt>
              <dd className="url">{monitor.url}</dd>
              <dt>Check interval</dt>
              <dd>
                {monitor.interval_minutes} {monitor.interval_minutes === 1 ? "minute" : "minutes"}
              </dd>
              <dt>Uptime (24 h)</dt>
              <dd>{formatUptime(monitor.uptime_24h)}</dd>
              <dt>Last check</dt>
              <dd>{monitor.last_checked_at ? formatDateTime(monitor.last_checked_at) : "–"}</dd>
            </dl>
            <div className="form-actions">
              <button onClick={() => setEditing(true)}>Edit</button>
              {monitor.paused ? (
                <button onClick={() => run(() => api.resumeMonitor(monitor.id))}>Resume</button>
              ) : (
                <button onClick={() => run(() => api.pauseMonitor(monitor.id))}>Pause</button>
              )}
              <button className="danger" onClick={remove}>
                Delete
              </button>
            </div>
          </>
        )}
      </div>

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

      <section>
        <h2>Recent checks</h2>
        {checks.length === 0 ? (
          <p className="muted">No checks yet.</p>
        ) : (
          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Result</th>
                  <th>Status code</th>
                  <th>Response time</th>
                  <th>Error</th>
                </tr>
              </thead>
              <tbody>
                {checks.map((check) => (
                  <tr key={check.id}>
                    <td>{formatDateTime(check.checked_at)}</td>
                    <td>
                      <span className={`badge ${check.passed ? "badge-up" : "badge-down"}`}>
                        {check.passed ? "Passed" : "Failed"}
                      </span>
                    </td>
                    <td>{check.status_code ?? "–"}</td>
                    <td>{check.response_time_ms} ms</td>
                    <td className="muted">{check.error ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
