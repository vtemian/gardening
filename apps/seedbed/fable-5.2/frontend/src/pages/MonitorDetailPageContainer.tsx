import { useCallback } from "react";
import { useParams } from "react-router-dom";
import { usePolling } from "../usePolling";
import { loadMonitorDetail } from "./loadMonitorDetail";
import { MonitorDetailPage } from "./MonitorDetailPage";
import { useMonitorDetailActions } from "./useMonitorDetailActions";

const REFRESH_MS = 15_000;

export function MonitorDetailPageContainer() {
  const id = Number(useParams().id);
  const load = useCallback(() => loadMonitorDetail(id), [id]);
  const { data, error, reload } = usePolling(load, REFRESH_MS);
  const actions = useMonitorDetailActions(reload);

  return <MonitorDetailPage detail={data} error={error} {...actions} />;
}
