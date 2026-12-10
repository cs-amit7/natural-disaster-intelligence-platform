import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/client.js";
import { AuthContext } from "../features/auth/authContext.js";
import LoginPage from "./LoginPage.jsx";

function renderLogin({ loginMock = vi.fn(), fromPath = "/report" } = {}) {
  return render(
    <AuthContext.Provider
      value={{
        user: null,
        loading: false,
        isAuthenticated: false,
        login: loginMock,
        register: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <MemoryRouter initialEntries={[{ pathname: "/login", state: { from: { pathname: fromPath } } }]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/report" element={<div>Report Target Page</div>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe("LoginPage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("validates email and password (min 8) before calling login API", async () => {
    const user = userEvent.setup();
    const loginMock = vi.fn();
    renderLogin({ loginMock });

    await user.type(screen.getByLabelText(/email/i), "not-an-email");
    await user.type(screen.getByLabelText(/password/i), "short");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(screen.getByText("Invalid email address")).toBeInTheDocument();
    expect(screen.getByText("Password must be at least 8 characters")).toBeInTheDocument();
    expect(loginMock).not.toHaveBeenCalled();
  });

  it("displays server error message when login fails", async () => {
    const user = userEvent.setup();
    const loginMock = vi
      .fn()
      .mockRejectedValueOnce(new ApiError({ status: 401, code: "UNAUTHENTICATED", message: "Invalid credentials" }));

    renderLogin({ loginMock });

    await user.type(screen.getByLabelText(/email/i), "citizen@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid credentials");
    expect(localStorage.length).toBe(0);
  });

  it("submits valid credentials, redirects to remembered target, and writes nothing to localStorage", async () => {
    const user = userEvent.setup();
    const loginMock = vi
      .fn()
      .mockResolvedValueOnce({ id: "u1", name: "Citizen", role: "citizen" });

    renderLogin({ loginMock, fromPath: "/report" });

    await user.type(screen.getByLabelText(/email/i), "Citizen@Example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(loginMock).toHaveBeenCalledWith({
      email: "citizen@example.com",
      password: "password123",
    });
    expect(await screen.findByText("Report Target Page")).toBeInTheDocument();
    expect(localStorage.length).toBe(0);
  });
});
