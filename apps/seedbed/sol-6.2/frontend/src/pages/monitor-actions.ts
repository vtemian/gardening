import type { NavigateFunction } from "react-router-dom";
import { api, completeRequest } from "../api";
import type { MonitorView } from "../generated/wire-types";
import type { MonitorDraft } from "./monitor-draft";

export async function createMonitor(payload: MonitorDraft, navigate: NavigateFunction) {
  const monitor = await api<MonitorView>("/monitors", { method: "POST", body: JSON.stringify(payload) });

  if (monitor === undefined) {
    throw new Error("Monitor creation returned no data.");
  }

  navigate(`/admin/monitors/${monitor.id}`);
}

export async function updateMonitor(id: string | undefined, payload: MonitorDraft) {
  const body = JSON.stringify(payload);
  await completeRequest(`/monitors/${id}`, { method: "PUT", body });
}

export async function setMonitorActive(id: string | undefined, active: boolean) {
  const body = JSON.stringify({ active });
  await completeRequest(`/monitors/${id}/activity`, { method: "PATCH", body });
}

export async function deleteMonitor(id: string | undefined, navigate: NavigateFunction) {
  await completeRequest(`/monitors/${id}`, { method: "DELETE" });
  navigate("/admin");
}
