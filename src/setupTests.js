import "@testing-library/jest-dom";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// Provide baseline public Firebase test config when .env is absent in CI/test runs.
vi.stubEnv("VITE_FIREBASE_API_KEY", import.meta.env.VITE_FIREBASE_API_KEY || "test-firebase-api-key");
vi.stubEnv("VITE_FIREBASE_AUTH_DOMAIN", import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "shopxpress-test.firebaseapp.com");
vi.stubEnv("VITE_FIREBASE_PROJECT_ID", import.meta.env.VITE_FIREBASE_PROJECT_ID || "shopxpress-test");
vi.stubEnv("VITE_FIREBASE_APP_ID", import.meta.env.VITE_FIREBASE_APP_ID || "1:1234567890:web:abcdef123456");

if (typeof window !== "undefined") {
  if (!window.matchMedia) {
    window.matchMedia = (query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    });
  }

  if (!window.IntersectionObserver) {
    window.IntersectionObserver = class IntersectionObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});
