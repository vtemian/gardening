import { CheckCircle2, CircleAlert, Clock3, History, Radio } from "lucide-react";
import { Feedback } from "./feedback";
import { IncidentList } from "./incident-list";
import { Panel } from "./panel";
import { PublicMonitors } from "./public-monitors";
import type { PublicStatus } from "./wire-types";

type PublicPageProps = { data?: PublicStatus; error?: string };

export function PublicPage({ data, error }: PublicPageProps): React.JSX.Element {
  const banner = {
    operational: {
      title: "All systems operational",
      detail: "All active monitors are responding normally.",
      icon: CheckCircle2,
    },
    disrupted: {
      title: "Service disruption",
      detail: "At least one active monitor is down.",
      icon: CircleAlert,
    },
    pending: {
      title: "Waiting for monitoring data",
      detail: "Status will update as active monitors are checked.",
      icon: Clock3,
    },
  };
  const current = data ? banner[data.overall] : null;

  return (
    <>
      <div className="intro">
        <h1>Service status</h1>
        <p>Live availability and incident history.</p>
      </div>
      <Feedback error={error} isLoading={!data} />
      {data && current && (
        <>
          <section className={`banner ${data.overall}`} aria-live="polite">
            <div className="banner-icon">
              <current.icon size={27} />
            </div>
            <div>
              <h2>{current.title}</h2>
              <p>{current.detail}</p>
            </div>
          </section>
          <PublicMonitors monitors={data.monitors} />
          <Panel title="Open incidents" icon={<Radio size={19} />}>
            <IncidentList incidents={data.open_incidents} empty="No open incidents." />
          </Panel>
          <Panel
            title="Incident history"
            icon={<History size={19} />}
            aside={<span className="muted">Last 7 days</span>}
          >
            <IncidentList incidents={data.recent_incidents} empty="No incidents in the last 7 days." />
          </Panel>
        </>
      )}
    </>
  );
}
