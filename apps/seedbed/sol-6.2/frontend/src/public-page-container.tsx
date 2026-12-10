import { readPublicStatus } from "./monitor-api";
import { PublicPage } from "./public-page";
import type { PublicStatus } from "./wire-types";
import { useApi } from "./use-api";

export function PublicPageContainer(): React.JSX.Element {
  const { data, error } = useApi<PublicStatus>("/status", readPublicStatus);

  return <PublicPage data={data} error={error} />;
}
