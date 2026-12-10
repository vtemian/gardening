import type { ReactElement } from "react";
import type { Check } from "../api";
import { formatDateTime } from "../format";

type RecentChecksProps = {
  checks: Array<Check>;
};

export function RecentChecks({ checks }: RecentChecksProps): ReactElement {
  return (
    <section>
      <h2>Recent checks</h2>
      {checks.length === 0 ? (
        <p className="muted">No checks yet.</p>
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Result</th>
                <th>Status code</th>
                <th>Response time</th>
                <th>Error</th>
              </tr>
            </thead>
            <tbody>
              {checks.map((check) => (
                <tr key={check.id}>
                  <td>{formatDateTime(check.checked_at)}</td>
                  <td>
                    <span className={`badge ${check.passed ? "badge-up" : "badge-down"}`}>
                      {check.passed ? "Passed" : "Failed"}
                    </span>
                  </td>
                  <td>{check.status_code ?? "–"}</td>
                  <td>{check.response_time_ms} ms</td>
                  <td className="muted">{check.error ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
