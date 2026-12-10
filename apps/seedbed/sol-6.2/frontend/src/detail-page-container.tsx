import { useNavigate, useParams } from "react-router-dom";
import { DetailPage } from "./detail-page";
import { readMonitorDetail } from "./monitor-api";
import type { MonitorDetail } from "./wire-types";
import { useApi } from "./use-api";
import { useMonitorActions } from "./use-monitor-actions";

export function DetailPageContainer(): React.JSX.Element {
  const { id } = useParams();
  const path = `/monitors/${id}`;
  const { data, error, refresh } = useApi<MonitorDetail>(path, readMonitorDetail);
  const navigate = useNavigate();
  const actions = useMonitorActions(path, refresh, () => void navigate("/admin"));

  return <DetailPage id={id} data={data} error={error} actions={actions} />;
}
