import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import axios from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockAuthState = vi.hoisted(() => ({
  user: null,
  claims: {},
  firebaseInitError: null,
}));

vi.mock("firebase/auth", () => ({
  onIdTokenChanged: (_auth, callback) => {
    callback(mockAuthState.user);
    return () => {};
  },
  onAuthStateChanged: (_auth, callback) => {
    callback(mockAuthState.user);
    return () => {};
  },
  getIdTokenResult: async () => ({ claims: mockAuthState.claims }),
  signInWithEmailAndPassword: vi.fn(),
  updateProfile: vi.fn().mockResolvedValue(undefined),
  signOut: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../firebase", () => ({
  get app() {
    return mockAuthState.firebaseInitError ? null : {};
  },
  get auth() {
    return mockAuthState.firebaseInitError
      ? null
      : {
          currentUser: mockAuthState.user,
          signOut: vi.fn().mockResolvedValue(undefined),
        };
  },
  get firebaseInitError() {
    return mockAuthState.firebaseInitError;
  },
}));

import App from "../App";
import "../components/ProductCard";
import "../pages/AdminLogin";
import "../pages/UserDashboard";

const LAZY_TIMEOUT = { timeout: 10000 };

describe("App rendering and GitHub Pages base-path routing", () => {
  beforeEach(() => {
    mockAuthState.user = null;
    mockAuthState.claims = {};
    mockAuthState.firebaseInitError = null;
    vi.spyOn(axios, "get").mockResolvedValue({ data: { products: [], categories: [] } });
  });

  it("renders an actionable configuration alert when Firebase initialization fails", async () => {
    mockAuthState.firebaseInitError = new Error(
      "Firebase client configuration is incomplete. Missing required environment variable(s): VITE_FIREBASE_API_KEY."
    );
    window.history.pushState({}, "", "/shopxpress-frontend/");
    render(<App />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/ShopXpress configuration error/i);
    expect(alert).toHaveTextContent(/VITE_FIREBASE_API_KEY/);
  });

  it("renders the storefront home page under /shopxpress-frontend/", async () => {
    window.history.pushState({}, "", "/shopxpress-frontend/");
    const { unmount } = render(<App />);

    expect(await screen.findByText(/Good things\./i, {}, LAZY_TIMEOUT)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Explore the store/i })).toHaveAttribute(
      "href",
      "/shopxpress-frontend/products"
    );
    expect(screen.getByRole("link", { name: /Sign in to your account/i })).toHaveAttribute(
      "href",
      "/shopxpress-frontend/login"
    );
    unmount();

    mockAuthState.user = {
      uid: "cust-home-1",
      email: "buyer@example.com",
      getIdToken: vi.fn().mockResolvedValue("token-home"),
      getIdTokenResult: vi.fn().mockResolvedValue({ claims: { role: "user" } }),
    };
    mockAuthState.claims = { role: "user" };
    render(<App />);
    expect(await screen.findByRole("link", { name: /Go to your account/i }, LAZY_TIMEOUT)).toHaveAttribute(
      "href",
      "/shopxpress-frontend/user-dashboard"
    );
  }, 20000);

  it("renders the product catalogue at /shopxpress-frontend/products", async () => {
    window.history.pushState({}, "", "/shopxpress-frontend/products");
    render(<App />);

    expect(
      await screen.findByRole("heading", { name: /Discover your next favourite\./i }, LAZY_TIMEOUT)
    ).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: /Breadcrumb/i })).toBeInTheDocument();
  }, 20000);

  it("renders customer login at /shopxpress-frontend/login and admin login at /shopxpress-frontend/admin-login", async () => {
    window.history.pushState({}, "", "/shopxpress-frontend/login");
    const { unmount } = render(<App />);
    expect(await screen.findByText(/Welcome back/i, {}, LAZY_TIMEOUT)).toBeInTheDocument();
    unmount();

    window.history.pushState({}, "", "/shopxpress-frontend/admin-login");
    render(<App />);
    expect(await screen.findByRole("heading", { name: /Admin Login/i }, LAZY_TIMEOUT)).toBeInTheDocument();
  }, 20000);

  it("redirects unauthenticated users from protected user and admin routes", async () => {
    window.history.pushState({}, "", "/shopxpress-frontend/cart");
    const { unmount } = render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Welcome back/i)).toBeInTheDocument();
    }, LAZY_TIMEOUT);
    unmount();

    window.history.pushState({}, "", "/shopxpress-frontend/checkout");
    const { unmount: unmountCheckout } = render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Welcome back/i)).toBeInTheDocument();
    }, LAZY_TIMEOUT);
    unmountCheckout();

    window.history.pushState({}, "", "/shopxpress-frontend/admin-dashboard");
    render(<App />);
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /Admin Login/i })).toBeInTheDocument();
    }, LAZY_TIMEOUT);
  }, 20000);

  it("redirects /dashboard to /user-dashboard for authenticated customers", async () => {
    mockAuthState.user = {
      uid: "cust-1",
      email: "buyer@example.com",
      displayName: "Buyer",
      getIdToken: vi.fn().mockResolvedValue("token-1"),
      getIdTokenResult: vi.fn().mockResolvedValue({ claims: { role: "user" } }),
    };
    mockAuthState.claims = { role: "user" };

    vi.spyOn(axios, "get").mockImplementation((url) => {
      if (url.includes("/users/profile")) {
        return Promise.resolve({
          data: { user: { name: "Buyer", email: "buyer@example.com", mobile: "9999999999" } },
        });
      }
      if (url.includes("/orders")) {
        return Promise.resolve({ data: { orders: [] } });
      }
      return Promise.resolve({ data: { products: [], categories: [] } });
    });

    window.history.pushState({}, "", "/shopxpress-frontend/dashboard");
    render(<App />);

    expect(await screen.findByRole("heading", { name: /My Account/i }, LAZY_TIMEOUT)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Personal & Contact Details/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Account Security & Session Info/i })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/shopxpress-frontend/user-dashboard");
  }, 20000);

  it("renders the dedicated My Orders page at /shopxpress-frontend/orders for authenticated customers", async () => {
    mockAuthState.user = {
      uid: "cust-2",
      email: "buyer@example.com",
      displayName: "Buyer",
      getIdToken: vi.fn().mockResolvedValue("token-2"),
      getIdTokenResult: vi.fn().mockResolvedValue({ claims: { role: "user" } }),
    };
    mockAuthState.claims = { role: "user" };

    vi.spyOn(axios, "get").mockImplementation((url) => {
      if (url.includes("/orders")) {
        return Promise.resolve({
          data: {
            orders: [
              { id: "ord-101", orderId: "ORD-101", total: 1499, status: "pending", items: [{ name: "Tote", quantity: 1 }] },
            ],
          },
        });
      }
      return Promise.resolve({ data: { products: [], categories: [] } });
    });

    window.history.pushState({}, "", "/shopxpress-frontend/orders");
    render(<App />);

    expect(await screen.findByRole("heading", { name: /My Orders/i }, LAZY_TIMEOUT)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Order History/i })).toBeInTheDocument();
    expect(screen.getByText(/#ORD-101/i)).toBeInTheDocument();
  }, 20000);

  it("renders the 404 NotFoundPage for unknown subpaths", async () => {
    window.history.pushState({}, "", "/shopxpress-frontend/non-existent-route");
    render(<App />);

    expect(await screen.findByText("404", {}, LAZY_TIMEOUT)).toBeInTheDocument();
    expect(screen.getByText(/Oops! Page Not Found/i)).toBeInTheDocument();
  });

  it("decodes GitHub Pages 404.html redirected query paths cleanly", () => {
    const pathname = "/shopxpress-frontend/";
    const search = "?/orders/ord-42&tab=items";
    const hash = "#details";
    const decoded = search
      .slice(1)
      .split("&")
      .map((segment) => segment.replace(/~and~/g, "&"))
      .join("?");
    expect(pathname.slice(0, -1) + decoded + hash).toBe(
      "/shopxpress-frontend/orders/ord-42?tab=items#details"
    );
  });
});
