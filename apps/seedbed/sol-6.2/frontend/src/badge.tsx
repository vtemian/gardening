import type { MonitorView } from "./wire-types";

type BadgeProps = { status: MonitorView["status"] };

const labels: Record<BadgeProps["status"], string> = {
  up: "Operational",
  down: "Down",
  pending: "Awaiting check",
  paused: "Paused",
};

export function Badge({ status }: BadgeProps): React.JSX.Element {
  return (
    <span className={`badge ${status}`}>
      <i />
      {labels[status]}
    </span>
  );
}
