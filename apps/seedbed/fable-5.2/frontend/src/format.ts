import type { MonitorStatus, OverallStatus } from "./api";

export const STATUS_LABELS: Record<MonitorStatus, string> = {
  up: "Operational",
  down: "Down",
  pending: "Pending",
  paused: "Paused",
};

export const OVERALL_LABELS: Record<OverallStatus, string> = {
  operational: "All systems operational",
  partial_outage: "Partial outage",
  major_outage: "Major outage",
  unknown: "Nothing is being monitored",
};

export function formatUptime(uptime: number | null): string {
  if (uptime === null) {
    return "–";
  }

  const flooredToHundredths = Math.floor(uptime * 100) / 100;

  return `${flooredToHundredths.toFixed(2)}%`;
}

export function formatDateTime(iso: string): string {
  const moment = new Date(iso);

  return moment.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function formatDuration(startIso: string, endIso: string | null, now = new Date()): string {
  const end = endIso ? new Date(endIso) : now;
  const minutes = Math.max(0, Math.round((end.getTime() - new Date(startIso).getTime()) / 60000));

  if (minutes < 1) {
    return "less than a minute";
  }

  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours} h ${minutes % 60} min`;
  }

  return `${Math.floor(hours / 24)} d ${hours % 24} h`;
}
