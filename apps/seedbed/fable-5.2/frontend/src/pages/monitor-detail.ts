import { api, type Check, type Incident, type Monitor } from "../api";

export type MonitorDetail = {
  monitor: Monitor;
  checks: Array<Check>;
  incidents: Array<Incident>;
};

export async function loadMonitorDetail(id: number): Promise<MonitorDetail> {
  const [monitor, checks, incidents] = await Promise.all([
    api.getMonitor(id),
    api.listChecks(id),
    api.listIncidents(id),
  ]);

  return { monitor, checks, incidents };
}
