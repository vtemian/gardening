import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import type { Monitor, MonitorInput } from "../api";
import { MonitorFormContainer } from "../components/monitor-form-container";
import { StatusBadge } from "../components/status-badge";
import { IncidentHistory } from "./incident-history";
import type { MonitorDetail } from "./monitor-detail";
import { MonitorSummary } from "./monitor-summary";
import { RecentChecks } from "./recent-checks";

type MonitorDetailPageProps = {
  detail: MonitorDetail | null;
  error: string | null;
  actionError: string | null;
  isEditing: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
  onUpdate: (monitor: Monitor, input: MonitorInput) => Promise<void>;
  onPause: (monitor: Monitor) => void;
  onResume: (monitor: Monitor) => void;
  onDelete: (monitor: Monitor) => void;
};

export function MonitorDetailPage({
  detail,
  error,
  actionError,
  isEditing,
  onEdit,
  onCancelEdit,
  onUpdate,
  onPause,
  onResume,
  onDelete,
}: MonitorDetailPageProps): ReactElement {
  if (!detail) {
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

  const { monitor, checks, incidents } = detail;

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
        {isEditing ? (
          <MonitorFormContainer
            initial={monitor}
            submitLabel="Save changes"
            onCancel={onCancelEdit}
            onSubmit={(input) => onUpdate(monitor, input)}
          />
        ) : (
          <MonitorSummary
            monitor={monitor}
            onEdit={onEdit}
            onPause={onPause}
            onResume={onResume}
            onDelete={onDelete}
          />
        )}
      </div>

      <IncidentHistory incidents={incidents} />
      <RecentChecks checks={checks} />
    </>
  );
}
