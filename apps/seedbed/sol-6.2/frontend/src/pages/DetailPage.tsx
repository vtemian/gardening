import { Activity, ArrowLeft, History } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { IncidentList } from "../IncidentList";
import { Feedback } from "../ui/Feedback";
import { Panel } from "../ui/Panel";
import type { MonitorDetail } from "../generated/wire-types";
import { RecentChecks } from "./RecentChecks";

export function DetailPage({
  data,
  error,
  children,
}: {
  data?: MonitorDetail;
  error?: string;
  children?: ReactNode;
}) {
  return (
    <>
      <Link className="back" to="/admin">
        <ArrowLeft size={16} /> All monitors
      </Link>
      <Feedback error={error} loading={!data} />
      {data && (
        <>
          {children}
          <Panel
            title="Recent checks"
            icon={<Activity size={19} />}
            aside={<span className="muted">Latest 50</span>}
          >
            <RecentChecks checks={data.checks} />
          </Panel>
          <Panel title="Incident history" icon={<History size={19} />}>
            <IncidentList incidents={data.incidents} empty="No incidents recorded." />
          </Panel>
        </>
      )}
    </>
  );
}
