import type { ReactElement } from "react";
import { api } from "../api";
import { usePolling } from "../use-polling";
import { AdminPage } from "./admin-page";
import { useMonitorListActions } from "./use-monitor-list-actions";

const REFRESH_MS = 15_000;

export function AdminPageContainer(): ReactElement {
  const { data, error, reload } = usePolling(api.listMonitors, REFRESH_MS);
  const actions = useMonitorListActions(reload);

  return (
    <AdminPage
      monitors={data}
      error={error}
      actionError={actions.actionError}
      onPause={actions.handlePause}
      onResume={actions.handleResume}
      onDelete={actions.handleDelete}
      onCreate={actions.handleCreate}
    />
  );
}
