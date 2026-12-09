import { Activity, ArrowUpRight } from "lucide-react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, NavLink, Route, Routes } from "react-router-dom";
import { AdminContainer } from "./pages/AdminContainer";
import { DetailContainer } from "./pages/DetailContainer";
import { PublicContainer } from "./pages/PublicContainer";

function App() {
  return (
    <BrowserRouter>
      <header className="site-header">
        <div className="site-inner">
          <Link to="/" className="brand">
            <span>
              <Activity size={22} />
            </span>
            Uptime
          </Link>
          <nav aria-label="Main navigation">
            <NavLink to="/" end>
              Status
            </NavLink>
            <NavLink to="/admin">
              Admin <ArrowUpRight size={14} />
            </NavLink>
          </nav>
        </div>
      </header>
      <main className="shell">
        <Routes>
          <Route path="/" element={<PublicContainer />} />
          <Route path="/admin" element={<AdminContainer />} />
          <Route path="/admin/monitors/:id" element={<DetailContainer />} />
          <Route
            path="*"
            element={
              <>
                <h1>Page not found</h1>
                <Link className="back" to="/">
                  Go to service status
                </Link>
              </>
            }
          />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

const root = document.getElementById("root");

if (!root) {
  throw new Error("Missing #root element.");
}

createRoot(root).render(<App />);
