import type { StatusReport } from "../api";
import { DateTime } from "../components/DateTime";
import { IncidentList } from "../components/IncidentList";
import { ServiceList } from "../components/ServiceList";
import { OVERALL_LABELS } from "../format";

type Props = {
  report: StatusReport | null;
  error: string | null;
};

export function StatusPage({ report, error }: Props) {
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
      <div className={`overall overall-${report.overall}`} role="status">
        <h1>{OVERALL_LABELS[report.overall]}</h1>
        <span>
          Updated <DateTime iso={report.generated_at} />
        </span>
      </div>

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
