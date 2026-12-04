import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { signInWithEmailAndPassword } from "firebase/auth";
import { describe, expect, it, vi } from "vitest";

vi.mock("firebase/auth", () => ({
  signInWithEmailAndPassword: vi.fn(),
  updateProfile: vi.fn().mockResolvedValue(undefined),
  onIdTokenChanged: (_auth, cb) => {
    cb(null);
    return () => {};
  },
}));

vi.mock("../firebase", () => ({
  app: {},
  auth: { currentUser: null, signOut: vi.fn() },
}));

import AuthForm from "../components/AuthForm";
import AdminLogin from "../pages/AdminLogin";
import UserDashboard from "../pages/UserDashboard";

describe("Authentication and account views", () => {
  it("renders AuthForm sign-in mode, toggles to sign-up mode, and handles auth errors", async () => {
    vi.mocked(signInWithEmailAndPassword).mockRejectedValueOnce({
      code: "auth/invalid-credential",
    });

    render(
      <MemoryRouter>
        <AuthForm />
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { name: /Welcome back/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Full name/i)).not.toBeInTheDocument();
    const submitButton = screen.getByRole("button", { name: /Sign in/i });
    expect(submitButton).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: "buyer@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/Password/i), {
      target: { value: "wrongpass" },
    });
    expect(submitButton).toBeEnabled();
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(/Invalid email or password\./i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /New to ShopXpress\? Create an account/i }));
    expect(screen.getByRole("heading", { name: /Create your account/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
  });

  it("renders AdminLogin form controls", () => {
    render(
      <MemoryRouter>
        <AdminLogin />
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { name: /Admin Login/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Admin Email/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Login as Admin/i })).toBeDisabled();
  });

  it("renders UserDashboard guest prompt when not signed in", async () => {
    render(
      <MemoryRouter>
        <UserDashboard />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Welcome to ShopXpress/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Login/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Browse Products/i })).toBeInTheDocument();
  });
});
