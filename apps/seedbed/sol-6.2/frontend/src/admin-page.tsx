import { Activity, ArrowRight, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "./badge";
import { Empty } from "./empty";
import { Feedback } from "./feedback";
import { MonitorFormContainer } from "./monitor-form-container";
import { Panel } from "./panel";
import type { AddMonitor } from "./use-add-monitor";
import type { MonitorList } from "./wire-types";

type AdminPageProps = AddMonitor & { data?: MonitorList; error?: string };

export function AdminPage({
  data,
  error,
  isAdding,
  onAdd,
  onCancel,
  onSave,
}: AdminPageProps): React.JSX.Element {
  return (
    <>
      <div className="intro split">
        <div>
          <h1>Monitors</h1>
          <p>Manage your endpoints and check intervals.</p>
        </div>
        {!isAdding && (
          <button className="button primary" onClick={onAdd}>
            <Plus size={18} /> Add monitor
          </button>
        )}
      </div>
      {isAdding && <MonitorFormContainer onCancel={onCancel} onSave={onSave} />}
      <Feedback error={error} isLoading={!data} />
      {data && (
        <Panel
          title="All monitors"
          icon={<Activity size={19} />}
          aside={<span className="muted">{data.length} total</span>}
        >
          {data.length ? (
            <ul className="rows">
              {data.map((monitor) => (
                <li key={monitor.id}>
                  <Link className="monitor-link" to={`/admin/monitors/${monitor.id}`}>
                    <div className="row-content">
                      <strong>{monitor.name}</strong>
                      <span>{monitor.url}</span>
                    </div>
                    <Badge status={monitor.status} />
                    <ArrowRight size={17} className="row-arrow" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Add a monitor to start tracking availability.</Empty>
          )}
        </Panel>
      )}
    </>
  );
}
