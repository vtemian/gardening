import { useParams } from "react-router-dom";
import { Feedback } from "../ui/Feedback";
import { useApi } from "../use-api";
import type { MonitorDetail } from "../generated/wire-types";
import { DeleteConfirmation } from "./DeleteConfirmation";
import { DetailPage } from "./DetailPage";
import { MonitorFormContainer } from "./MonitorFormContainer";
import { MonitorSummary } from "./MonitorSummary";
import { useDetailActions } from "./use-detail-actions";

export function DetailContainer() {
  const { id } = useParams();
  const { data, error, refresh } = useApi<MonitorDetail>(`/monitors/${id}`);
  const actions = useDetailActions(id, refresh);

  if (!data) {
    return <DetailPage error={error} />;
  }

  return (
    <DetailPage data={data} error={error}>
      <MonitorSummary
        monitor={data}
        disabled={actions.working || actions.dialog !== undefined}
        onEdit={() => actions.setDialog("edit")}
        onToggle={() => void actions.pauseOrResume(data.active)}
        onDelete={() => actions.setDialog("delete")}
      />
      <Feedback error={actions.error} />
      {actions.dialog === "delete" && (
        <DeleteConfirmation
          working={actions.working}
          onDelete={actions.remove}
          onCancel={() => actions.setDialog(undefined)}
        />
      )}
      {actions.dialog === "edit" && (
        <MonitorFormContainer
          key={id}
          monitor={data}
          onSave={actions.save}
          onCancel={() => actions.setDialog(undefined)}
        />
      )}
    </DetailPage>
  );
}
