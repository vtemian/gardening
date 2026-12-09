import { Link } from "react-router-dom";

export function MonitorUnavailable({ error }: { error: string | null }) {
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
