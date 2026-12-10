import { type ReactElement, useCallback } from "react";
import { useParams } from "react-router-dom";
import { usePolling } from "../use-polling";
import { loadMonitorDetail } from "./monitor-detail";
import { MonitorDetailPage } from "./monitor-detail-page";
import { useMonitorDetailActions } from "./use-monitor-detail-actions";

const REFRESH_MS = 15_000;

export function MonitorDetailPageContainer(): ReactElement {
  const id = Number(useParams().id);
  const load = useCallback(() => loadMonitorDetail(id), [id]);
  const { data, error, reload } = usePolling(load, REFRESH_MS);
  const actions = useMonitorDetailActions(reload);

  return (
    <MonitorDetailPage
      detail={data}
      error={error}
      actionError={actions.actionError}
      isEditing={actions.isEditing}
      onEdit={actions.handleEdit}
      onCancelEdit={actions.handleCancelEdit}
      onUpdate={actions.handleUpdate}
      onPause={actions.handlePause}
      onResume={actions.handleResume}
      onDelete={actions.handleDelete}
    />
  );
}
