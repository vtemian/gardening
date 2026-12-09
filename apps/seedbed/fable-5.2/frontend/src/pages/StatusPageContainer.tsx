import { api } from "../api";
import { usePolling } from "../usePolling";
import { StatusPage } from "./StatusPage";

const REFRESH_MS = 30_000;

export function StatusPageContainer() {
  const { data, error } = usePolling(api.status, REFRESH_MS);

  return <StatusPage report={data} error={error} />;
}
