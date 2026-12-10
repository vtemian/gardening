import { Activity } from "lucide-react";
import { Empty } from "./empty";
import { formatDate } from "./format-date";
import { Panel } from "./panel";
import type { MonitorDetail } from "./wire-types";

type RecentChecksProps = { checks: MonitorDetail["checks"] };

export function RecentChecks({ checks }: RecentChecksProps): React.JSX.Element {
  return (
    <Panel
      title="Recent checks"
      icon={<Activity size={19} />}
      aside={<span className="muted">Latest 50</span>}
    >
      {checks.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Checked at</th>
                <th>Result</th>
                <th>HTTP status</th>
                <th>Response time</th>
              </tr>
            </thead>
            <tbody>
              {checks.map((check) => (
                <tr key={check.id}>
                  <td>{formatDate(check.checked_at)}</td>
                  <td>
                    <span className={`badge ${check.passed ? "up" : "down"}`}>
                      <i />
                      {check.passed ? "Passed" : "Failed"}
                    </span>
                  </td>
                  <td>{check.status_code ?? "No response"}</td>
                  <td>{check.response_time_ms} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No checks recorded yet.</Empty>
      )}
    </Panel>
  );
}
