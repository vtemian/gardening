type CheckView = {
  id: number;
  checked_at: string;
  status_code: number | null;
  response_time_ms: number;
  passed: boolean;
};

export type IncidentView = {
  id: number;
  opened_at: string;
  resolved_at: string | null;
};

export type MonitorDetail = {
  id: number;
  name: string;
  url: string;
  interval_minutes: number;
  active: boolean;
  status: "up" | "down" | "pending" | "paused";
  checks: Array<CheckView>;
  incidents: Array<IncidentView>;
};

export type MonitorInput = {
  name: string;
  url: string;
  interval_minutes: 1 | 5 | 15;
};

export type MonitorView = {
  id: number;
  name: string;
  url: string;
  interval_minutes: number;
  active: boolean;
  status: "up" | "down" | "pending" | "paused";
};

export type PublicIncident = {
  id: number;
  opened_at: string;
  resolved_at: string | null;
  monitor_name: string;
};

type PublicMonitor = {
  name: string;
  status: "up" | "down" | "pending" | "paused";
  uptime_24h: number | null;
};

export type PublicStatus = {
  overall: "operational" | "disrupted" | "pending";
  monitors: Array<PublicMonitor>;
  open_incidents: Array<PublicIncident>;
  recent_incidents: Array<PublicIncident>;
};

export type MonitorList = Array<MonitorView>;
