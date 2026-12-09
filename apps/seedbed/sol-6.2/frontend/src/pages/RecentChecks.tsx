import { formatDate } from "../format-date";
import { Empty } from "../ui/Empty";
import type { MonitorDetail } from "../generated/wire-types";

export function RecentChecks({ checks }: { checks: MonitorDetail["checks"] }) {
  if (!checks.length) {
    return <Empty>No checks recorded yet.</Empty>;
  }

  return (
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
  );
}
