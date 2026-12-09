import { Link } from "react-router-dom";
import { IncidentHistory } from "../components/IncidentHistory";
import { MonitorCard } from "../components/MonitorCard";
import { MonitorUnavailable } from "../components/MonitorUnavailable";
import { RecentChecks } from "../components/RecentChecks";
import { StatusBadge } from "../components/StatusBadge";
import type { MonitorDetail } from "./loadMonitorDetail";
import type { MonitorDetailActions } from "./useMonitorDetailActions";

type Props = MonitorDetailActions & {
  detail: MonitorDetail | null;
  error: string | null;
};

export function MonitorDetailPage({ detail, error, actionError, ...actions }: Props) {
  if (!detail) {
    return <MonitorUnavailable error={error} />;
  }

  return (
    <>
      <p>
        <Link to="/admin">← All monitors</Link>
      </p>
      <div className="title-row">
        <h1>{detail.monitor.name}</h1>
        <StatusBadge status={detail.monitor.status} />
      </div>
      {(error || actionError) && (
        <p className="error" role="alert">
          {actionError ?? `Could not refresh: ${error}`}
        </p>
      )}

      <div className="card padded">
        <MonitorCard monitor={detail.monitor} {...actions} />
      </div>

      <IncidentHistory incidents={detail.incidents} />

      <RecentChecks checks={detail.checks} />
    </>
  );
}
