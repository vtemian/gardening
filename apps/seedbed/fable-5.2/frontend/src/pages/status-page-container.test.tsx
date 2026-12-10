import { render, screen, within } from "@testing-library/react";
import type { StatusReport } from "../api";
import { mockApi } from "../test-utils";
import { StatusPageContainer } from "./status-page-container";

const base: StatusReport = {
  overall: "partial_outage",
  generated_at: "2026-01-02T12:00:00Z",
  monitors: [
    { id: 1, name: "Website", status: "up", uptime_24h: 99.5 },
    { id: 2, name: "API", status: "down", uptime_24h: 80 },
    { id: 3, name: "Batch", status: "paused", uptime_24h: null },
  ],
  open_incidents: [{ id: 11, monitor_name: "API", started_at: "2026-01-02T11:00:00Z", resolved_at: null }],
  recent_incidents: [
    { id: 11, monitor_name: "API", started_at: "2026-01-02T11:00:00Z", resolved_at: null },
    {
      id: 10,
      monitor_name: "Website",
      started_at: "2026-01-01T08:00:00Z",
      resolved_at: "2026-01-01T08:30:00Z",
    },
  ],
};

function section(title: string) {
  return within(screen.getByRole("heading", { name: title }).closest("section")!);
}

test("should show overall status, services, open and recent incidents when the status loads", async () => {
  mockApi({ "GET /api/status": base });
  render(<StatusPageContainer />);

  expect(await screen.findByRole("heading", { name: "Partial outage" })).toBeInTheDocument();

  const services = section("Services");
  const rows = services.getAllByRole("listitem");
  expect(rows).toHaveLength(3);
  expect(rows[0]).toHaveTextContent("Website");
  expect(rows[0]).toHaveTextContent("99.50% uptime (24 h)");
  expect(rows[0]).toHaveTextContent("Operational");
  expect(rows[1]).toHaveTextContent("Down");
  expect(rows[2]).toHaveTextContent("Paused");

  const open = section("Open incidents").getAllByRole("listitem");
  expect(open).toHaveLength(1);
  expect(open[0]).toHaveTextContent("API");
  expect(open[0]).toHaveTextContent("Ongoing");

  const recent = section("Incidents in the last 7 days").getAllByRole("listitem");
  expect(recent).toHaveLength(2);
  expect(recent[1]).toHaveTextContent("Website");
  expect(recent[1]).toHaveTextContent("Resolved");
  expect(recent[1]).toHaveTextContent("30 min");
});

test("should show all operational and no incident lists when nothing is wrong", async () => {
  mockApi({
    "GET /api/status": {
      ...base,
      overall: "operational",
      open_incidents: [],
      recent_incidents: [],
    },
  });
  render(<StatusPageContainer />);

  expect(await screen.findByRole("heading", { name: "All systems operational" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Open incidents" })).not.toBeInTheDocument();
  expect(screen.getByText("No incidents in the last 7 days.")).toBeInTheDocument();
});

test("should show an error when the API answers with a server error", async () => {
  mockApi({ "GET /api/status": () => new Response("{}", { status: 503 }) });
  render(<StatusPageContainer />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the status");
});
