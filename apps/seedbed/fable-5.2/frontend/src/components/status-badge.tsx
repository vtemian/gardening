import type { ReactElement } from "react";
import type { MonitorStatus } from "../api";
import { STATUS_LABELS } from "../format";

type StatusBadgeProps = {
  status: MonitorStatus;
};

export function StatusBadge({ status }: StatusBadgeProps): ReactElement {
  return <span className={`badge badge-${status}`}>{STATUS_LABELS[status]}</span>;
}
