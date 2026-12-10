import { Globe2 } from "lucide-react";
import { Badge } from "./badge";
import { Empty } from "./empty";
import { Panel } from "./panel";
import type { PublicStatus } from "./wire-types";

type PublicMonitorsProps = { monitors: PublicStatus["monitors"] };

export function PublicMonitors({ monitors }: PublicMonitorsProps): React.JSX.Element {
  const occurrences = new Map<string, number>();
  const rows = monitors.map((monitor) => {
    const occurrence = (occurrences.get(monitor.name) ?? 0) + 1;
    occurrences.set(monitor.name, occurrence);

    return { monitor, key: `${occurrence}:${monitor.name}` };
  });

  return (
    <Panel title="Monitors" icon={<Globe2 size={19} />} aside={<span className="muted">Last 24 hours</span>}>
      {rows.length ? (
        <ul className="rows">
          {rows.map(({ monitor, key }) => (
            <li key={key} className="public-monitor">
              <div className="row-content">
                <strong>{monitor.name}</strong>
                <Badge status={monitor.status} />
              </div>
              <div className="uptime">
                <strong>
                  {monitor.uptime_24h === null ? "No checks" : `${monitor.uptime_24h.toFixed(2)}%`}
                </strong>
                <span>24h uptime</span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No monitors have been added.</Empty>
      )}
    </Panel>
  );
}
