import { CheckCircle2, CircleAlert, Clock3, Globe2, History, Radio } from "lucide-react";
import { IncidentList } from "../IncidentList";
import { Feedback } from "../ui/Feedback";
import { Panel } from "../ui/Panel";
import type { PublicStatus } from "../generated/wire-types";
import { PublicMonitors } from "./PublicMonitors";

const banners = {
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

export function PublicPage({ data, error }: { data?: PublicStatus; error?: string }) {
  const current = data ? banners[data.overall] : null;

  return (
    <>
      <div className="intro">
        <h1>Service status</h1>
        <p>Live availability and incident history.</p>
      </div>
      <Feedback error={error} loading={!data} />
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
          <Panel
            title="Monitors"
            icon={<Globe2 size={19} />}
            aside={<span className="muted">Last 24 hours</span>}
          >
            <PublicMonitors monitors={data.monitors} />
          </Panel>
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
