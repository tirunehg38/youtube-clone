import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AuthProvider, useAuth } from "./AuthContext";
import { authRequest } from "../api/auth";

jest.mock("../api/auth", () => ({ authRequest: jest.fn() }));

function Consumer() {
  const { currentUser, loading, authError, login, logout } = useAuth();
  return <>
    <p>{loading ? "Restoring" : currentUser?.name || "Signed out"}</p>
    {authError && <p role="alert">{authError}</p>}
    <button onClick={() => login("creator@example.com", "a-password")}>Login</button>
    <button onClick={logout}>Logout</button>
  </>;
}

beforeEach(() => { jest.resetAllMocks(); localStorage.clear(); });

test("restores the server session and removes legacy plaintext storage", async () => {
  localStorage.setItem("yt_clone_users_db", "legacy password data");
  localStorage.setItem("yt_clone_current_user", "untrusted session");
  authRequest.mockResolvedValue({ user: { name: "Creator" } });
  render(<AuthProvider><Consumer /></AuthProvider>);
  await screen.findByText("Creator");
  expect(authRequest).toHaveBeenCalledWith("/me");
  expect(localStorage.getItem("yt_clone_users_db")).toBeNull();
  expect(localStorage.getItem("yt_clone_current_user")).toBeNull();
});

test("login and logout update state only after successful server responses", async () => {
  authRequest.mockRejectedValueOnce(Object.assign(new Error("Sign in"), { status: 401 }));
  render(<AuthProvider><Consumer /></AuthProvider>);
  await screen.findByText("Signed out");
  authRequest.mockResolvedValueOnce({ user: { name: "Creator" } });
  fireEvent.click(screen.getByText("Login"));
  await screen.findByText("Creator");
  expect(authRequest).toHaveBeenLastCalledWith("/login", "post", { email: "creator@example.com", password: "a-password" });
  authRequest.mockRejectedValueOnce(new Error("Server unavailable"));
  fireEvent.click(screen.getByText("Logout"));
  await screen.findByRole("alert");
  expect(screen.getByText("Creator")).toBeTruthy();
  authRequest.mockResolvedValueOnce({ success: true });
  fireEvent.click(screen.getByText("Logout"));
  await screen.findByText("Signed out");
  expect(authRequest).toHaveBeenLastCalledWith("/logout", "post", {});
});

test("an expired session is cleared when the tab regains focus", async () => {
  authRequest.mockResolvedValueOnce({ user: { name: "Creator" } });
  render(<AuthProvider><Consumer /></AuthProvider>);
  await screen.findByText("Creator");
  authRequest.mockRejectedValueOnce(Object.assign(new Error("Expired"), { status: 401 }));
  fireEvent(window, new Event("focus"));
  await waitFor(() => expect(screen.getByText("Signed out")).toBeTruthy());
});
