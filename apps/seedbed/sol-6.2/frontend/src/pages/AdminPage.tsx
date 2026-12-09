import { Activity, ArrowRight, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../Badge";
import { Empty } from "../ui/Empty";
import { Feedback } from "../ui/Feedback";
import { Panel } from "../ui/Panel";
import type { MonitorView } from "../generated/wire-types";

export function AdminPage({
  data,
  error,
  form,
  onAdd,
}: {
  data?: MonitorView[];
  error?: string;
  form: ReactNode;
  onAdd: () => void;
}) {
  return (
    <>
      <div className="intro split">
        <div>
          <h1>Monitors</h1>
          <p>Manage your endpoints and check intervals.</p>
        </div>
        {!form && (
          <button className="button primary" onClick={onAdd}>
            <Plus size={18} /> Add monitor
          </button>
        )}
      </div>
      {form}
      <Feedback error={error} loading={!data} />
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
