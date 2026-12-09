import { api } from "../api";
import { usePolling } from "../usePolling";
import { AdminPage } from "./AdminPage";
import { useAdminActions } from "./useAdminActions";

const REFRESH_MS = 15_000;

export function AdminPageContainer() {
  const { data, error, reload } = usePolling(api.listMonitors, REFRESH_MS);
  const actions = useAdminActions(reload);

  return <AdminPage monitors={data} error={error} {...actions} />;
}
