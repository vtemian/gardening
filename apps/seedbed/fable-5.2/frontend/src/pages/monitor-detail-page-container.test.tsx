import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { Monitor } from "../api";
import { mockApi } from "../test-utils";
import { MonitorDetailPageContainer } from "./monitor-detail-page-container";

const monitor: Monitor = {
  id: 7,
  name: "API",
  url: "https://api.example.com/health",
  interval_minutes: 1,
  paused: false,
  status: "down",
  uptime_24h: 50,
  last_checked_at: "2026-01-02T12:00:00Z",
  created_at: "2026-01-01T12:00:00Z",
};

const routes = {
  "GET /api/monitors/7": monitor,
  "GET /api/monitors/7/checks": [
    {
      id: 2,
      checked_at: "2026-01-02T12:00:00Z",
      passed: false,
      status_code: null,
      response_time_ms: 10000,
      error: "Timed out after 10s",
    },
    {
      id: 1,
      checked_at: "2026-01-02T11:59:00Z",
      passed: true,
      status_code: 200,
      response_time_ms: 123,
      error: null,
    },
  ],
  "GET /api/monitors/7/incidents": [
    { id: 3, started_at: "2026-01-02T12:00:00Z", resolved_at: null },
    { id: 2, started_at: "2026-01-01T08:00:00Z", resolved_at: "2026-01-01T08:45:00Z" },
  ],
};

function renderPage() {
  render(
    <MemoryRouter
      initialEntries={["/admin/monitors/7"]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="/admin/monitors/:id" element={<MonitorDetailPageContainer />} />
      </Routes>
    </MemoryRouter>,
  );
}

function bodyRows(title: string): Array<HTMLElement> {
  const section = screen.getByRole("heading", { name: title }).closest("section")!;
  const [, ...withoutHeaderRow] = within(section).getAllByRole("row");

  return withoutHeaderRow;
}

test("should show recent checks and incident history when the monitor loads", async () => {
  mockApi(routes);
  renderPage();

  expect(await screen.findByRole("heading", { name: "API" })).toBeInTheDocument();
  expect(screen.getByText("https://api.example.com/health")).toBeInTheDocument();

  const checks = bodyRows("Recent checks");
  expect(checks).toHaveLength(2);
  expect(checks[0]).toHaveTextContent("Failed");
  expect(checks[0]).toHaveTextContent("Timed out after 10s");
  expect(checks[1]).toHaveTextContent("Passed");
  expect(checks[1]).toHaveTextContent("200");
  expect(checks[1]).toHaveTextContent("123 ms");

  const incidents = bodyRows("Incident history");
  expect(incidents).toHaveLength(2);
  expect(incidents[0]).toHaveTextContent("Ongoing");
  expect(incidents[1]).toHaveTextContent("45 min");
});

test("should save the edited monitor when the form is submitted", async () => {
  let current = monitor;
  const { calls } = mockApi({
    ...routes,
    "GET /api/monitors/7": () => current,
    "PATCH /api/monitors/7": (body) => (current = { ...monitor, ...body }),
  });
  const user = userEvent.setup();
  renderPage();

  await user.click(await screen.findByRole("button", { name: "Edit" }));
  const name = screen.getByLabelText("Name");
  expect(name).toHaveValue("API");
  expect(screen.getByLabelText("URL")).toHaveValue("https://api.example.com/health");
  await user.clear(name);
  await user.type(name, "Public API");
  await user.selectOptions(screen.getByLabelText("Check every"), "5");
  await user.click(screen.getByRole("button", { name: "Save changes" }));

  expect(await screen.findByRole("heading", { name: "Public API" })).toBeInTheDocument();
  expect(calls.find((call) => call.key === "PATCH /api/monitors/7")!.body).toEqual({
    name: "Public API",
    url: "https://api.example.com/health",
    interval_minutes: 5,
  });
});

test("should show an error when the monitor is unknown", async () => {
  mockApi({
    "GET /api/monitors/7": () =>
      new Response(JSON.stringify({ detail: "Monitor not found" }), { status: 404 }),
    "GET /api/monitors/7/checks": [],
    "GET /api/monitors/7/incidents": [],
  });
  renderPage();
  expect(await screen.findByRole("alert")).toHaveTextContent("Monitor not found");
});

test("should show an error when the API answers with a server error", async () => {
  mockApi({
    ...routes,
    "GET /api/monitors/7/checks": () =>
      new Response(JSON.stringify({ detail: "Database is down" }), { status: 503 }),
  });
  renderPage();

  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the monitor: Database is down");
});
