import { Activity, ArrowUpRight } from "lucide-react";
import { BrowserRouter, Link, NavLink, Route, Routes } from "react-router-dom";
import { AdminPageContainer } from "./admin-page-container";
import { DetailPageContainer } from "./detail-page-container";
import { PublicPageContainer } from "./public-page-container";

export function App(): React.JSX.Element {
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
          <Route path="/" element={<PublicPageContainer />} />
          <Route path="/admin" element={<AdminPageContainer />} />
          <Route path="/admin/monitors/:id" element={<DetailPageContainer />} />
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
