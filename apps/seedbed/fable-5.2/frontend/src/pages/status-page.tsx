import type { ReactElement } from "react";
import type { StatusReport } from "../api";
import { OVERALL_LABELS, formatDateTime } from "../format";
import { IncidentList } from "./incident-list";
import { ServiceList } from "./service-list";

type StatusPageProps = {
  report: StatusReport | null;
  error: string | null;
};

export function StatusPage({ report, error }: StatusPageProps): ReactElement {
  if (!report) {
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
      <output className={`overall overall-${report.overall}`}>
        <h1>{OVERALL_LABELS[report.overall]}</h1>
        <span>Updated {formatDateTime(report.generated_at)}</span>
      </output>

      {report.open_incidents.length > 0 && (
        <section>
          <h2>Open incidents</h2>
          <IncidentList incidents={report.open_incidents} />
        </section>
      )}

      <section>
        <h2>Services</h2>
        <ServiceList monitors={report.monitors} />
      </section>

      <section>
        <h2>Incidents in the last 7 days</h2>
        {report.recent_incidents.length === 0 ? (
          <p className="muted">No incidents in the last 7 days.</p>
        ) : (
          <IncidentList incidents={report.recent_incidents} />
        )}
      </section>
    </>
  );
}
