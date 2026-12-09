import type { MonitorInput, MonitorView } from "../generated/wire-types";

export type MonitorDraft = Pick<MonitorInput, "name" | "url"> & {
  interval_minutes: MonitorView["interval_minutes"];
};
