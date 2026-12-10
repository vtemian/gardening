import { api, request } from "./api.ts";
import type { MonitorDetail, MonitorInput, MonitorList, MonitorView, PublicStatus } from "./wire-types";

export type MonitorDraft = Omit<MonitorInput, "interval_minutes"> & Pick<MonitorView, "interval_minutes">;

export function readPublicStatus(path: string, signal: AbortSignal): Promise<PublicStatus> {
  const options = { signal };

  return api<PublicStatus>(path, options);
}

export function readMonitors(path: string, signal: AbortSignal): Promise<MonitorList> {
  const options = { signal };

  return api<MonitorList>(path, options);
}

export function readMonitorDetail(path: string, signal: AbortSignal): Promise<MonitorDetail> {
  const options = { signal };

  return api<MonitorDetail>(path, options);
}

export function createMonitor(payload: MonitorDraft): Promise<MonitorView> {
  const body = JSON.stringify(payload);

  return api<MonitorView>("/monitors", { method: "POST", body });
}

export async function updateMonitor(path: string, payload: MonitorDraft): Promise<void> {
  const body = JSON.stringify(payload);

  await request(path, { method: "PUT", body });
}

export async function setMonitorActivity(path: string, isActive: boolean): Promise<void> {
  const body = JSON.stringify({ active: isActive });

  await request(path + "/activity", { method: "PATCH", body });
}
