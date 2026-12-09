import type { Monitor } from "../api";
import { formatUptime } from "../format";
import { DateTime } from "./DateTime";

type Props = {
  monitor: Monitor;
  pause: (id: number) => void;
  resume: (id: number) => void;
  remove: (monitor: Monitor) => void;
  startEditing: () => void;
};

export function MonitorFacts({ monitor, pause, resume, remove, startEditing }: Props) {
  return (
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
        <dd>{monitor.last_checked_at ? <DateTime iso={monitor.last_checked_at} /> : "–"}</dd>
      </dl>
      <div className="form-actions">
        <button onClick={startEditing}>Edit</button>
        {monitor.paused ? (
          <button onClick={() => resume(monitor.id)}>Resume</button>
        ) : (
          <button onClick={() => pause(monitor.id)}>Pause</button>
        )}
        <button className="danger" onClick={() => remove(monitor)}>
          Delete
        </button>
      </div>
    </>
  );
}
