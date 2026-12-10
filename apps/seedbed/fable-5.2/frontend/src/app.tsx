import type { ReactElement } from "react";
import { NavLink, Route, Routes } from "react-router-dom";
import { AdminPageContainer } from "./pages/admin-page-container";
import { MonitorDetailPageContainer } from "./pages/monitor-detail-page-container";
import { StatusPageContainer } from "./pages/status-page-container";

export function App(): ReactElement {
  return (
    <>
      <header className="topbar">
        <nav>
          <span className="brand">Uptime Monitor</span>
          <NavLink to="/" end>
            Status
          </NavLink>
          <NavLink to="/admin">Admin</NavLink>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<StatusPageContainer />} />
          <Route path="/admin" element={<AdminPageContainer />} />
          <Route path="/admin/monitors/:id" element={<MonitorDetailPageContainer />} />
          <Route path="*" element={<p>Page not found.</p>} />
        </Routes>
      </main>
    </>
  );
}
