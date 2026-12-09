import { useEffect, useState } from 'react';

export type Status = 'up' | 'down' | 'pending' | 'paused';
export type Interval = 1 | 5 | 15;
export type MonitorInput = { name: string; url: string; interval_minutes: Interval };
export type Monitor = MonitorInput & { id: number; active: boolean; status: Status };
export type Incident = { id: number; opened_at: string; resolved_at: string | null };
export type PublicIncident = Incident & { monitor_name: string };
export type Check = {
  id: number;
  checked_at: string;
  status_code: number | null;
  response_time_ms: number;
  passed: boolean;
};
export type MonitorDetail = Monitor & { checks: Check[]; incidents: Incident[] };
export type PublicStatus = {
  overall: 'operational' | 'disrupted' | 'pending';
  monitors: { name: string; status: Status; uptime_24h: number | null }[];
  open_incidents: PublicIncident[];
  recent_incidents: PublicIncident[];
};

export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch('/api' + path, {
    ...options,
    headers: options?.body ? { 'Content-Type': 'application/json' } : undefined,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body?.detail;
    throw new Error(
      typeof detail === 'string' ? detail :
      Array.isArray(detail) ? detail[0]?.msg ?? 'Invalid input' :
      `Request failed (${response.status})`,
    );
  }
  return response.status === 204 ? undefined as T : response.json();
}

export function useApi<T>(path: string) {
  const [state, setState] = useState<{ path: string; data?: T; error?: string }>();
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let inFlight = false;
    async function load() {
      if (inFlight) return;
      inFlight = true;
      try {
        const data = await api<T>(path, { signal: controller.signal });
        if (!controller.signal.aborted) setState({ path, data });
      } catch (error) {
        if (!controller.signal.aborted) {
          setState(current => ({
            path, data: current?.path === path ? current.data : undefined,
            error: message(error),
          }));
        }
      } finally {
        inFlight = false;
      }
    }
    void load();
    const timer = window.setInterval(load, 15_000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [path, revision]);
  return { ...(state?.path === path ? state : {}), refresh: () => setRevision(value => value + 1) };
}

export function message(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}
