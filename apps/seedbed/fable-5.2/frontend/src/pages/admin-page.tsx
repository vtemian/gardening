import type { ReactElement } from "react";
import type { Monitor, MonitorInput } from "../api";
import { MonitorFormContainer } from "../components/monitor-form-container";
import { MonitorList } from "./monitor-list";

type AdminPageProps = {
  monitors: Array<Monitor> | null;
  error: string | null;
  actionError: string | null;
  onPause: (monitor: Monitor) => void;
  onResume: (monitor: Monitor) => void;
  onDelete: (monitor: Monitor) => void;
  onCreate: (input: MonitorInput) => Promise<void>;
};

export function AdminPage({
  monitors,
  error,
  actionError,
  onPause,
  onResume,
  onDelete,
  onCreate,
}: AdminPageProps): ReactElement {
  return (
    <>
      <h1>Monitors</h1>
      {(error || actionError) && (
        <p className="error" role="alert">
          {actionError ?? `Could not load monitors: ${error}`}
        </p>
      )}

      <MonitorList
        monitors={monitors}
        error={error}
        onPause={onPause}
        onResume={onResume}
        onDelete={onDelete}
      />

      <section>
        <h2>Add a monitor</h2>
        <div className="card padded">
          <MonitorFormContainer submitLabel="Add monitor" onSubmit={onCreate} />
        </div>
      </section>
    </>
  );
}
