import type { MonitorView } from "./generated/wire-types";

type Status = MonitorView["status"];

const labels: Record<Status, string> = {
  up: "Operational",
  down: "Down",
  pending: "Awaiting check",
  paused: "Paused",
};

export function Badge({ status }: { status: Status }) {
  return (
    <span className={`badge ${status}`}>
      <i />
      {labels[status]}
    </span>
  );
}
