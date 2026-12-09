import { useApi } from "../use-api";
import type { PublicStatus } from "../generated/wire-types";
import { PublicPage } from "./PublicPage";

export function PublicContainer() {
  const { data, error } = useApi<PublicStatus>("/status");

  return <PublicPage data={data} error={error} />;
}
