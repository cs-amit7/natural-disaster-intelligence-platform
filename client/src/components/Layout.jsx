import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../features/auth/useAuth.js";
import ColdStartBanner from "./ColdStartBanner.jsx";

function navLinkClass({ isActive }) {
  return isActive
    ? "rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white"
    : "rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900";
}

export default function Layout() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleLogout() {
    await logout();
    setMenuOpen(false);
    navigate("/");
  }

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-4">
            <Link
              to="/"
              onClick={closeMenu}
              className="text-lg font-bold tracking-tight text-slate-900"
            >
              NDIP
            </Link>

            <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
              <NavLink to="/" end className={navLinkClass}>
                Map
              </NavLink>
              <NavLink to="/shelters" className={navLinkClass}>
                Shelters
              </NavLink>
              <NavLink to="/guides" className={navLinkClass}>
                Guides
              </NavLink>
              {user?.role === "citizen" && (
                <>
                  <NavLink to="/report" className={navLinkClass}>
                    Report
                  </NavLink>
                  <NavLink to="/my-reports" className={navLinkClass}>
                    My Reports
                  </NavLink>
                </>
              )}
              {user?.role === "authority" && (
                <NavLink to="/dashboard" className={navLinkClass}>
                  Dashboard
                </NavLink>
              )}
              {user?.role === "admin" && (
                <NavLink to="/admin" className={navLinkClass}>
                  Admin
                </NavLink>
              )}
            </nav>
          </div>

          <div className="hidden items-center gap-3 md:flex">
            {loading ? (
              <span className="text-sm text-slate-500">Loading…</span>
            ) : user ? (
              <>
                <span className="text-sm text-slate-700">
                  <span className="font-medium text-slate-900">{user.name}</span>{" "}
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium uppercase text-slate-700">
                    {user.role}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className={navLinkClass}>
                  Login
                </NavLink>
                <NavLink
                  to="/register"
                  className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800"
                >
                  Register
                </NavLink>
              </>
            )}
          </div>

          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label="Toggle navigation menu"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 md:hidden"
          >
            {menuOpen ? "Close" : "Menu"}
          </button>
        </div>

        {menuOpen && (
          <nav
            id="mobile-nav"
            aria-label="Mobile navigation"
            className="border-t border-slate-200 bg-white px-4 py-3 md:hidden"
          >
            <div className="flex flex-col gap-1">
              <NavLink to="/" end className={navLinkClass} onClick={closeMenu}>
                Map
              </NavLink>
              <NavLink to="/shelters" className={navLinkClass} onClick={closeMenu}>
                Shelters
              </NavLink>
              <NavLink to="/guides" className={navLinkClass} onClick={closeMenu}>
                Guides
              </NavLink>
              {user?.role === "citizen" && (
                <>
                  <NavLink to="/report" className={navLinkClass} onClick={closeMenu}>
                    Report
                  </NavLink>
                  <NavLink to="/my-reports" className={navLinkClass} onClick={closeMenu}>
                    My Reports
                  </NavLink>
                </>
              )}
              {user?.role === "authority" && (
                <NavLink to="/dashboard" className={navLinkClass} onClick={closeMenu}>
                  Dashboard
                </NavLink>
              )}
              {user?.role === "admin" && (
                <NavLink to="/admin" className={navLinkClass} onClick={closeMenu}>
                  Admin
                </NavLink>
              )}
            </div>

            <div className="mt-3 border-t border-slate-200 pt-3">
              {loading ? (
                <span className="text-sm text-slate-500">Loading…</span>
              ) : user ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-slate-700">
                    <span className="font-medium text-slate-900">{user.name}</span> ({user.role})
                  </span>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                  >
                    Logout
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  <NavLink to="/login" className={navLinkClass} onClick={closeMenu}>
                    Login
                  </NavLink>
                  <NavLink to="/register" className={navLinkClass} onClick={closeMenu}>
                    Register
                  </NavLink>
                </div>
              )}
            </div>
          </nav>
        )}
      </header>

      <ColdStartBanner />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
