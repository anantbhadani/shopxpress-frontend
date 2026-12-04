import axios from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getFirebaseConfig, getFirebaseConfigResult, resolveApiUrl } from "../config/env";
import { addProduct, deleteProduct, fetchProducts } from "../api/products";

describe("Environment, API, and Firebase configuration", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("normalizes a configured VITE_API_URL by trimming whitespace and trailing slashes", () => {
    expect(resolveApiUrl({ VITE_API_URL: " https://api.shopxpress.test/api/// " })).toBe(
      "https://api.shopxpress.test/api"
    );
  });

  it("uses localhost only in Vite dev mode and never uses localhost implicitly in production", () => {
    expect(resolveApiUrl({ DEV: true, MODE: "development" })).toBe("http://localhost:5000/api");
    expect(resolveApiUrl({ DEV: false, MODE: "production" })).toBe(
      "https://shopxpress-backend.onrender.com/api"
    );
    expect(resolveApiUrl({})).toBe("https://shopxpress-backend.onrender.com/api");
  });

  it("throws an understandable error when VITE_API_URL is malformed", () => {
    expect(() => resolveApiUrl({ VITE_API_URL: "not-a-valid-url" })).toThrow(
      /Invalid VITE_API_URL/
    );
  });

  it("parses valid Firebase configuration and omits empty optional keys", () => {
    const config = getFirebaseConfig({
      VITE_FIREBASE_API_KEY: "AIza-test",
      VITE_FIREBASE_AUTH_DOMAIN: "demo.firebaseapp.com",
      VITE_FIREBASE_DATABASE_URL: "",
      VITE_FIREBASE_PROJECT_ID: "demo-project",
      VITE_FIREBASE_STORAGE_BUCKET: "demo.appspot.com",
      VITE_FIREBASE_MESSAGING_SENDER_ID: "",
      VITE_FIREBASE_APP_ID: "1:123:web:456",
    });

    expect(config).toEqual({
      apiKey: "AIza-test",
      authDomain: "demo.firebaseapp.com",
      projectId: "demo-project",
      storageBucket: "demo.appspot.com",
      appId: "1:123:web:456",
    });
    expect(config).not.toHaveProperty("databaseURL");
    expect(config).not.toHaveProperty("messagingSenderId");
  });

  it("returns actionable error details and throws listing missing required VITE_FIREBASE_* variables", () => {
    const result = getFirebaseConfigResult({ VITE_FIREBASE_API_KEY: "only-key" });
    expect(result.config).toBeNull();
    expect(result.missing).toEqual([
      "VITE_FIREBASE_AUTH_DOMAIN",
      "VITE_FIREBASE_PROJECT_ID",
      "VITE_FIREBASE_APP_ID",
    ]);
    expect(result.error?.message).toMatch(/VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID/);

    expect(() => getFirebaseConfig({ VITE_FIREBASE_API_KEY: "only-key" })).toThrow(
      /VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID/
    );
  });

  it("initializes firebase.js cleanly with error state instead of crashing module load when env is missing", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_FIREBASE_API_KEY", "");
    vi.stubEnv("VITE_FIREBASE_AUTH_DOMAIN", "");
    vi.stubEnv("VITE_FIREBASE_PROJECT_ID", "");
    vi.stubEnv("VITE_FIREBASE_APP_ID", "");
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const firebaseModule = await import("../firebase");
    expect(firebaseModule.app).toBeNull();
    expect(firebaseModule.auth).toBeNull();
    expect(firebaseModule.firebaseInitError?.message).toMatch(/VITE_FIREBASE_API_KEY/);
    expect(consoleErrorSpy).toHaveBeenCalled();

    // Restore valid test env stubs for remaining test modules
    vi.stubEnv("VITE_FIREBASE_API_KEY", "test-firebase-api-key");
    vi.stubEnv("VITE_FIREBASE_AUTH_DOMAIN", "shopxpress-test.firebaseapp.com");
    vi.stubEnv("VITE_FIREBASE_PROJECT_ID", "shopxpress-test");
    vi.stubEnv("VITE_FIREBASE_APP_ID", "1:1234567890:web:abcdef123456");
    vi.resetModules();
  });

  it("products API helpers call expected endpoints and handle errors", async () => {
    const mockProducts = [{ id: "p1", name: "Ceramic Mug", price: 399 }];
    const getSpy = vi.spyOn(axios, "get").mockResolvedValueOnce({
      data: { products: mockProducts },
    });
    const postSpy = vi.spyOn(axios, "post").mockResolvedValueOnce({ status: 201 });
    const deleteSpy = vi.spyOn(axios, "delete").mockResolvedValueOnce({ status: 200 });

    const result = await fetchProducts();
    expect(getSpy).toHaveBeenCalledWith(expect.stringMatching(/\/products$/));
    expect(result).toEqual(mockProducts);

    await addProduct({ name: "Mug", price: 399 });
    expect(postSpy).toHaveBeenCalledWith(
      expect.stringMatching(/\/add-product$/),
      expect.any(FormData),
      expect.objectContaining({ headers: { "Content-Type": "multipart/form-data" } })
    );

    await deleteProduct("p1");
    expect(deleteSpy).toHaveBeenCalledWith(expect.stringMatching(/\/product\/p1$/));

    vi.spyOn(console, "error").mockImplementation(() => {});
    getSpy.mockRejectedValueOnce(new Error("Network error"));
    const fallback = await fetchProducts();
    expect(fallback).toEqual([]);
  });

  it("uses the Vite /api proxy automatically in dev when accessed from a LAN or tunnel hostname", () => {
    const originalLocation = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { hostname: "demo-client.ngrok-free.app" },
    });

    try {
      expect(resolveApiUrl({ DEV: true, MODE: "development" })).toBe("/api");
      expect(
        resolveApiUrl({ DEV: true, MODE: "development", VITE_API_URL: "http://localhost:5000/api" })
      ).toBe("/api");
      expect(
        resolveApiUrl({ DEV: false, MODE: "production" })
      ).toBe("https://shopxpress-backend.onrender.com/api");
    } finally {
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      });
    }
  });
});
