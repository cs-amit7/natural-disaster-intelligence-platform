import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AuthContext } from "./authContext.js";
import RequireRole from "./RequireRole.jsx";

function LoginProbe() {
  const location = useLocation();
  return (
    <div>
      <h1>Login Page</h1>
      <p data-testid="from-path">{location.state?.from?.pathname}</p>
    </div>
  );
}

function renderWithAuth(authValue, initialEntry = "/dashboard") {
  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/login" element={<LoginProbe />} />
          <Route element={<RequireRole roles={["authority"]} />}>
            <Route path="/dashboard" element={<div>Authority Dashboard Content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe("RequireRole", () => {
  it("renders a loading state without flashing login while auth is loading", () => {
    renderWithAuth({ user: null, loading: true });

    expect(screen.getByRole("status")).toHaveTextContent(/checking session/i);
    expect(screen.queryByText("Login Page")).not.toBeInTheDocument();
  });

  it("redirects unauthenticated users to /login and remembers target location", () => {
    renderWithAuth({ user: null, loading: false }, "/dashboard");

    expect(screen.getByText("Login Page")).toBeInTheDocument();
    expect(screen.getByTestId("from-path")).toHaveTextContent("/dashboard");
  });

  it("renders 403 Forbidden page when user lacks the required role", () => {
    renderWithAuth({
      user: { id: "u1", name: "Asha", role: "citizen" },
      loading: false,
    });

    expect(screen.getByRole("alert")).toHaveTextContent("403");
    expect(screen.getByText("Access denied")).toBeInTheDocument();
    expect(screen.queryByText("Authority Dashboard Content")).not.toBeInTheDocument();
  });

  it("renders protected route when user has an allowed role", () => {
    renderWithAuth({
      user: { id: "u2", name: "Officer", role: "authority" },
      loading: false,
    });

    expect(screen.getByText("Authority Dashboard Content")).toBeInTheDocument();
  });
});
