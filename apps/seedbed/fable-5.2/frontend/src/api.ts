export type MonitorStatus = "pending" | "up" | "down" | "paused";
export type Interval = 1 | 5 | 15;
export const INTERVALS: Array<Interval> = [1, 5, 15];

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
  monitors: Array<PublicMonitor>;
  open_incidents: Array<PublicIncident>;
  recent_incidents: Array<PublicIncident>;
  generated_at: string;
};

type FastApiValidationIssue = {
  loc?: Array<string | number>;
  msg: string;
};

type FailureBody = {
  detail?: string | Array<FastApiValidationIssue>;
};

class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

function issueText(issue: FastApiValidationIssue): string {
  const field = issue.loc?.[issue.loc.length - 1];

  return field && field !== "body" ? `${field}: ${issue.msg}` : issue.msg;
}

function detailText(body: FailureBody, fallback: string): string {
  if (typeof body.detail === "string") {
    return body.detail;
  }

  if (Array.isArray(body.detail)) {
    return body.detail.map(issueText).join("; ");
  }

  return fallback;
}

async function errorMessage(response: Response): Promise<string> {
  const statusOnly = `Request failed (${response.status})`;

  try {
    return detailText(await response.json(), statusOnly);
  } catch {
    return statusOnly;
  }
}

async function request<TAnswer>(path: string, method = "GET", input?: MonitorInput): Promise<TAnswer> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: input === undefined ? undefined : { "Content-Type": "application/json" },
    body: input === undefined ? undefined : JSON.stringify(input),
  });

  if (!response.ok) {
    throw new ApiError(await errorMessage(response), response.status);
  }

  const answer = response.status === 204 ? undefined : await response.json();

  return answer;
}

export const api = {
  status: (): Promise<StatusReport> => request<StatusReport>("/status"),
  listMonitors: (): Promise<Array<Monitor>> => request<Array<Monitor>>("/monitors"),
  getMonitor: (id: number): Promise<Monitor> => request<Monitor>(`/monitors/${id}`),
  createMonitor: (input: MonitorInput): Promise<Monitor> => request<Monitor>("/monitors", "POST", input),
  updateMonitor: (id: number, input: MonitorInput): Promise<Monitor> =>
    request<Monitor>(`/monitors/${id}`, "PATCH", input),
  pauseMonitor: (id: number): Promise<Monitor> => request<Monitor>(`/monitors/${id}/pause`, "POST"),
  resumeMonitor: (id: number): Promise<Monitor> => request<Monitor>(`/monitors/${id}/resume`, "POST"),
  deleteMonitor: (id: number): Promise<void> => request<void>(`/monitors/${id}`, "DELETE"),
  listChecks: (id: number): Promise<Array<Check>> => request<Array<Check>>(`/monitors/${id}/checks`),
  listIncidents: (id: number): Promise<Array<Incident>> =>
    request<Array<Incident>>(`/monitors/${id}/incidents`),
};
