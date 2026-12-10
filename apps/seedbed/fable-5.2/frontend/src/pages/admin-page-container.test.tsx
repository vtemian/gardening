import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import type { Monitor } from "../api";
import { mockApi } from "../test-utils";
import { AdminPageContainer } from "./admin-page-container";

const monitor: Monitor = {
  id: 1,
  name: "Website",
  url: "https://example.com/",
  interval_minutes: 5,
  paused: false,
  status: "up",
  uptime_24h: 100,
  last_checked_at: "2026-01-02T12:00:00Z",
  created_at: "2026-01-01T12:00:00Z",
};

function renderPage() {
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AdminPageContainer />
    </MemoryRouter>,
  );
}

test("should list monitors with their URL, interval and status when they load", async () => {
  mockApi({ "GET /api/monitors": [monitor] });
  renderPage();

  const row = (await screen.findByRole("link", { name: "Website" })).closest("tr")!;
  expect(row).toHaveTextContent("https://example.com/");
  expect(row).toHaveTextContent("5 min");
  expect(row).toHaveTextContent("Operational");
  expect(row).toHaveTextContent("100.00%");
});

test("should add a monitor when the form is submitted", async () => {
  const monitors: Array<Monitor> = [];
  const { calls } = mockApi({
    "GET /api/monitors": () => monitors,
    "POST /api/monitors": (body) => {
      const created: Monitor = { ...monitor, ...body, status: "pending" };
      monitors.push(created);

      return created;
    },
  });
  const user = userEvent.setup();
  renderPage();
  await screen.findByText(/No monitors yet/);

  await user.type(screen.getByLabelText("Name"), "Docs");
  await user.type(screen.getByLabelText("URL"), "https://docs.example.com");
  await user.selectOptions(screen.getByLabelText("Check every"), "15");
  await user.click(screen.getByRole("button", { name: "Add monitor" }));

  expect(await screen.findByRole("link", { name: "Docs" })).toBeInTheDocument();
  expect(calls.find((call) => call.key === "POST /api/monitors")!.body).toEqual({
    name: "Docs",
    url: "https://docs.example.com",
    interval_minutes: 15,
  });
  expect(screen.getByLabelText("Name")).toHaveValue("");
});

test("should show the server's validation error and keep the input when saving fails", async () => {
  mockApi({
    "GET /api/monitors": [],
    "POST /api/monitors": () =>
      new Response(JSON.stringify({ detail: [{ loc: ["body", "url"], msg: "Value error, bad URL" }] }), {
        status: 422,
      }),
  });
  const user = userEvent.setup();
  renderPage();
  await screen.findByText(/No monitors yet/);

  await user.type(screen.getByLabelText("Name"), "Docs");
  await user.type(screen.getByLabelText("URL"), "https://docs.example.com");
  await user.click(screen.getByRole("button", { name: "Add monitor" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("url: Value error, bad URL");
  expect(screen.getByLabelText("Name")).toHaveValue("Docs");
});

test("should pause and resume a monitor when its buttons are clicked", async () => {
  let current = monitor;
  const { calls } = mockApi({
    "GET /api/monitors": () => [current],
    "POST /api/monitors/1/pause": () => (current = { ...monitor, paused: true, status: "paused" }),
    "POST /api/monitors/1/resume": () => (current = monitor),
  });
  const user = userEvent.setup();
  renderPage();

  await user.click(await screen.findByRole("button", { name: "Pause" }));
  await user.click(await screen.findByRole("button", { name: "Resume" }));
  expect(await screen.findByRole("button", { name: "Pause" })).toBeInTheDocument();
  expect(calls.map((call) => call.key).filter((key) => key.startsWith("POST"))).toEqual([
    "POST /api/monitors/1/pause",
    "POST /api/monitors/1/resume",
  ]);
});

test("should delete a monitor only when the confirmation is accepted", async () => {
  let monitors = [monitor];
  const { calls } = mockApi({
    "GET /api/monitors": () => monitors,
    "DELETE /api/monitors/1": () => {
      monitors = [];

      return undefined;
    },
  });
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  const user = userEvent.setup();
  renderPage();

  const row = (await screen.findByRole("link", { name: "Website" })).closest("tr")!;
  await user.click(within(row).getByRole("button", { name: "Delete" }));
  expect(calls.some((call) => call.key.startsWith("DELETE"))).toBe(false);

  confirm.mockReturnValue(true);
  await user.click(within(row).getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(screen.getByText(/No monitors yet/)).toBeInTheDocument());
});

test("should show an error when the API answers with a server error", async () => {
  mockApi({
    "GET /api/monitors": () => new Response(JSON.stringify({ detail: "Database is down" }), { status: 503 }),
  });
  renderPage();

  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load monitors: Database is down");
});
