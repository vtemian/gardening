import { NavLink, Route, Routes } from "react-router-dom";
import { AdminPage } from "./pages/AdminPage";
import { MonitorDetailPage } from "./pages/MonitorDetailPage";
import { StatusPage } from "./pages/StatusPage";

export function App() {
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
          <Route path="/" element={<StatusPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin/monitors/:id" element={<MonitorDetailPage />} />
          <Route path="*" element={<p>Page not found.</p>} />
        </Routes>
      </main>
    </>
  );
}
