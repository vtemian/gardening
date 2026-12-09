import type { Monitor } from "../api";
import { MonitorFormContainer } from "../components/MonitorFormContainer";
import { MonitorTable } from "../components/MonitorTable";
import type { AdminActions } from "./useAdminActions";

type Props = AdminActions & {
  monitors: Monitor[] | null;
  error: string | null;
};

export function AdminPage({ monitors, error, actionError, pause, resume, remove, create }: Props) {
  return (
    <>
      <h1>Monitors</h1>
      {(error || actionError) && (
        <p className="error" role="alert">
          {actionError ?? `Could not load monitors: ${error}`}
        </p>
      )}

      <MonitorTable monitors={monitors} error={error} onPause={pause} onResume={resume} onRemove={remove} />

      <section>
        <h2>Add a monitor</h2>
        <div className="card padded">
          <MonitorFormContainer submitLabel="Add monitor" onSubmit={create} />
        </div>
      </section>
    </>
  );
}
