export type MonitorStatus = "pending" | "up" | "down" | "paused";
export type Interval = 1 | 5 | 15;
export const INTERVALS: Interval[] = [1, 5, 15];

export type Monitor = {
  id: number;
  name: string;
  url: string;
  interval_minutes: Interval;
  paused: boolean;
  status: MonitorStatus;
  uptime_24h: number | null;
  last_checked_at: string | null;
  created_at: string;
};

export type MonitorInput = {
  name: string;
  url: string;
  interval_minutes: Interval;
};

export type Check = {
  id: number;
  checked_at: string;
  passed: boolean;
  status_code: number | null;
  response_time_ms: number;
  error: string | null;
};

export type Incident = {
  id: number;
  started_at: string;
  resolved_at: string | null;
};

export type PublicMonitor = {
  id: number;
  name: string;
  status: MonitorStatus;
  uptime_24h: number | null;
};

export type PublicIncident = Incident & {
  monitor_name: string;
};

export type OverallStatus = "operational" | "partial_outage" | "major_outage" | "unknown";

export type StatusReport = {
  overall: OverallStatus;
  monitors: PublicMonitor[];
  open_incidents: PublicIncident[];
  recent_incidents: PublicIncident[];
  generated_at: string;
};

type ValidationIssue = { loc?: unknown[]; msg: string };
type FailureBody = { detail?: string | ValidationIssue[] };

class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export function parseInterval(raw: string): Interval {
  const found = INTERVALS.find((minutes) => minutes === Number(raw));

  if (found === undefined) {
    throw new Error(`"${raw}" is not a check interval`);
  }

  return found;
}

function describeIssue(issue: ValidationIssue): string {
  const field = issue.loc?.[issue.loc.length - 1];

  return field && field !== "body" ? `${field}: ${issue.msg}` : issue.msg;
}

function describeFailure(body: FailureBody, fallback: string): string {
  if (typeof body.detail === "string") {
    return body.detail;
  }

  if (Array.isArray(body.detail)) {
    return body.detail.map(describeIssue).join("; ");
  }

  return fallback;
}

async function errorMessage(response: Response): Promise<string> {
  const fallback = `Request failed (${response.status})`;

  try {
    return describeFailure(await response.json(), fallback);
  } catch {
    return fallback;
  }
}

async function send(path: string, method: string, body?: MonitorInput): Promise<Response> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!response.ok) {
    throw new ApiError(await errorMessage(response), response.status);
  }

  return response;
}

async function request<T>(path: string, method = "GET", body?: MonitorInput): Promise<T> {
  const response = await send(path, method, body);

  return response.json();
}

export const api = {
  status: () => request<StatusReport>("/status"),
  listMonitors: () => request<Monitor[]>("/monitors"),
  getMonitor: (id: number) => request<Monitor>(`/monitors/${id}`),
  createMonitor: (input: MonitorInput) => request<Monitor>("/monitors", "POST", input),
  updateMonitor: (id: number, input: MonitorInput) => request<Monitor>(`/monitors/${id}`, "PATCH", input),
  pauseMonitor: (id: number) => request<Monitor>(`/monitors/${id}/pause`, "POST"),
  resumeMonitor: (id: number) => request<Monitor>(`/monitors/${id}/resume`, "POST"),
  deleteMonitor: async (id: number): Promise<void> => {
    await send(`/monitors/${id}`, "DELETE");
  },
  listChecks: (id: number) => request<Check[]>(`/monitors/${id}/checks`),
  listIncidents: (id: number) => request<Incident[]>(`/monitors/${id}/incidents`),
};
