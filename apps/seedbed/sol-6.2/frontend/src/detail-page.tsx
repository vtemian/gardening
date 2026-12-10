import { ArrowLeft, History } from "lucide-react";
import { Link } from "react-router-dom";
import { DetailActions } from "./detail-actions";
import { Feedback } from "./feedback";
import { IncidentList } from "./incident-list";
import { Panel } from "./panel";
import { RecentChecks } from "./recent-checks";
import type { MonitorActions } from "./use-monitor-actions";
import type { MonitorDetail } from "./wire-types";

type DetailPageProps = {
  id?: string;
  data?: MonitorDetail;
  error?: string;
  actions: MonitorActions;
};

export function DetailPage({ id, data, error, actions }: DetailPageProps): React.JSX.Element {
  return (
    <>
      <Link className="back" to="/admin">
        <ArrowLeft size={16} /> All monitors
      </Link>
      <Feedback error={error} isLoading={!data} />
      {data && (
        <>
          <DetailActions id={id} monitor={data} actions={actions} />
          <RecentChecks checks={data.checks} />
          <Panel title="Incident history" icon={<History size={19} />}>
            <IncidentList incidents={data.incidents} empty="No incidents recorded." />
          </Panel>
        </>
      )}
    </>
  );
}
