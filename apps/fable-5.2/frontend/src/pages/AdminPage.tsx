import { useState } from "react";
import { Link } from "react-router-dom";
import { api, type Monitor } from "../api";
import { MonitorForm } from "../components/MonitorForm";
import { StatusBadge } from "../components/StatusBadge";
import { formatDateTime, formatUptime } from "../format";
import { usePolling } from "../usePolling";

const REFRESH_MS = 15_000;

export function AdminPage() {
  const { data: monitors, error, reload } = usePolling(api.listMonitors, REFRESH_MS);
  const [actionError, setActionError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>) {
    setActionError(null);
    try {
      await action();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    }
    await reload();
  }

  function remove(monitor: Monitor) {
    if (window.confirm(`Delete "${monitor.name}" with its checks and incident history?`)) {
      run(() => api.deleteMonitor(monitor.id));
    }
  }

  return (
    <>
      <h1>Monitors</h1>
      {(error || actionError) && (
        <p className="error" role="alert">
          {actionError ?? `Could not load monitors: ${error}`}
        </p>
      )}

      {monitors === null ? (
        !error && <p className="muted">Loading…</p>
      ) : monitors.length === 0 ? (
        <p className="muted">No monitors yet. Add the first one below.</p>
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>URL</th>
                <th>Interval</th>
                <th>Status</th>
                <th>Uptime (24 h)</th>
                <th>Last check</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {monitors.map((monitor) => (
                <tr key={monitor.id}>
                  <td>
                    <Link to={`/admin/monitors/${monitor.id}`}>{monitor.name}</Link>
                  </td>
                  <td className="url">{monitor.url}</td>
                  <td>{monitor.interval_minutes} min</td>
                  <td>
                    <StatusBadge status={monitor.status} />
                  </td>
                  <td>{formatUptime(monitor.uptime_24h)}</td>
                  <td>{monitor.last_checked_at ? formatDateTime(monitor.last_checked_at) : "–"}</td>
                  <td className="actions">
                    {monitor.paused ? (
                      <button onClick={() => run(() => api.resumeMonitor(monitor.id))}>Resume</button>
                    ) : (
                      <button onClick={() => run(() => api.pauseMonitor(monitor.id))}>Pause</button>
                    )}
                    <Link className="button" to={`/admin/monitors/${monitor.id}`}>
                      Edit
                    </Link>
                    <button className="danger" onClick={() => remove(monitor)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <section>
        <h2>Add a monitor</h2>
        <div className="card padded">
          <MonitorForm
            submitLabel="Add monitor"
            onSubmit={async (input) => {
              await api.createMonitor(input);
              await reload();
            }}
          />
        </div>
      </section>
    </>
  );
}
