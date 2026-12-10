import { AdminPage } from "./admin-page";
import { readMonitors } from "./monitor-api";
import { useAddMonitor } from "./use-add-monitor";
import type { MonitorList } from "./wire-types";
import { useApi } from "./use-api";

export function AdminPageContainer(): React.JSX.Element {
  const { data, error } = useApi<MonitorList>("/monitors", readMonitors);
  const add = useAddMonitor();

  return <AdminPage data={data} error={error} {...add} />;
}
