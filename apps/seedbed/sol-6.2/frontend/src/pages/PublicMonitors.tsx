import { Badge } from "../Badge";
import { Empty } from "../ui/Empty";
import type { PublicStatus } from "../generated/wire-types";

export function PublicMonitors({ monitors }: { monitors: PublicStatus["monitors"] }) {
  if (!monitors.length) {
    return <Empty>No monitors have been added.</Empty>;
  }

  const occurrences = new Map<string, number>();
  const rows = monitors.map((monitor) => {
    const occurrence = (occurrences.get(monitor.name) ?? 0) + 1;
    occurrences.set(monitor.name, occurrence);

    return (
      <li key={JSON.stringify([monitor.name, occurrence])} className="public-monitor">
        <div className="row-content">
          <strong>{monitor.name}</strong>
          <Badge status={monitor.status} />
        </div>
        <div className="uptime">
          <strong>{monitor.uptime_24h === null ? "No checks" : `${monitor.uptime_24h.toFixed(2)}%`}</strong>
          <span>24h uptime</span>
        </div>
      </li>
    );
  });

  return <ul className="rows">{rows}</ul>;
}
