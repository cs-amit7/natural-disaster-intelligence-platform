import { Suspense, lazy } from "react";
import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import RequireRole from "./features/auth/RequireRole.jsx";
import GuidesPage from "./pages/GuidesPage.jsx";
import HomePage from "./pages/HomePage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import MyReportsPage from "./pages/MyReportsPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import ReportPage from "./pages/ReportPage.jsx";
import SheltersPage from "./pages/SheltersPage.jsx";

const DashboardPage = lazy(() => import("./pages/DashboardPage.jsx"));
const AdminPage = lazy(() => import("./pages/AdminPage.jsx"));

function RouteLoadingFallback() {
  return (
    <div role="status" className="p-6 text-center text-sm text-slate-600">
      Loading page…
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/shelters" element={<SheltersPage />} />
        <Route path="/guides" element={<GuidesPage />} />

        <Route element={<RequireRole roles={["citizen"]} />}>
          <Route path="/report" element={<ReportPage />} />
          <Route path="/my-reports" element={<MyReportsPage />} />
        </Route>

        <Route element={<RequireRole roles={["authority"]} />}>
          <Route
            path="/dashboard"
            element={
              <Suspense fallback={<RouteLoadingFallback />}>
                <DashboardPage />
              </Suspense>
            }
          />
        </Route>

        <Route element={<RequireRole roles={["admin"]} />}>
          <Route
            path="/admin"
            element={
              <Suspense fallback={<RouteLoadingFallback />}>
                <AdminPage />
              </Suspense>
            }
          />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
