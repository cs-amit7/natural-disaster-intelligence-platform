import { Navigate, Outlet, useLocation } from "react-router-dom";
import ForbiddenPage from "../../pages/ForbiddenPage.jsx";
import { useAuth } from "./useAuth.js";

export default function RequireRole({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-[40vh] items-center justify-center p-6 text-sm text-slate-600"
      >
        Checking session…
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (Array.isArray(roles) && roles.length > 0 && !roles.includes(user.role)) {
    return <ForbiddenPage />;
  }

  return children ?? <Outlet />;
}
