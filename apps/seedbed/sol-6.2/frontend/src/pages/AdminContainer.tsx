import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useApi } from "../use-api";
import type { MonitorView } from "../generated/wire-types";
import { AdminPage } from "./AdminPage";
import { createMonitor } from "./monitor-actions";
import { MonitorFormContainer } from "./MonitorFormContainer";
import type { MonitorDraft } from "./monitor-draft";

export function AdminContainer() {
  const [adding, setAdding] = useState(false);
  const { data, error } = useApi<MonitorView[]>("/monitors");
  const navigate = useNavigate();
  const onSave = (payload: MonitorDraft) => createMonitor(payload, navigate);
  const form = adding ? <MonitorFormContainer onCancel={() => setAdding(false)} onSave={onSave} /> : null;

  return <AdminPage data={data} error={error} form={form} onAdd={() => setAdding(true)} />;
}
