import type { MonitorStatus } from "../api";
import { STATUS_LABELS } from "../format";

export function StatusBadge({ status }: { status: MonitorStatus }) {
  return <span className={`badge badge-${status}`}>{STATUS_LABELS[status]}</span>;
}
