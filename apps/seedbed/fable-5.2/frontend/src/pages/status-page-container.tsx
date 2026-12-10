import type { ReactElement } from "react";
import { api } from "../api";
import { usePolling } from "../use-polling";
import { StatusPage } from "./status-page";

const REFRESH_MS = 30_000;

export function StatusPageContainer(): ReactElement {
  const { data, error } = usePolling(api.status, REFRESH_MS);

  return <StatusPage report={data} error={error} />;
}
