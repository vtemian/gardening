import { NavLink, Route, Routes } from "react-router-dom";
import { AdminPageContainer } from "./pages/AdminPageContainer";
import { MonitorDetailPageContainer } from "./pages/MonitorDetailPageContainer";
import { StatusPageContainer } from "./pages/StatusPageContainer";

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
          <Route path="/" element={<StatusPageContainer />} />
          <Route path="/admin" element={<AdminPageContainer />} />
          <Route path="/admin/monitors/:id" element={<MonitorDetailPageContainer />} />
          <Route path="*" element={<p>Page not found.</p>} />
        </Routes>
      </main>
    </>
  );
}
