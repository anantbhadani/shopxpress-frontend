import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import axios from "axios";
import { describe, expect, it, vi } from "vitest";

vi.mock("firebase/auth", () => ({
  onIdTokenChanged: (_auth, cb) => {
    cb({
      uid: "cust-crop-1",
      email: "buyer@example.com",
      displayName: "Buyer",
      emailVerified: true,
      metadata: { creationTime: "2026-01-01T00:00:00Z" },
      providerData: [{ providerId: "password" }],
      getIdToken: vi.fn().mockResolvedValue("token-crop"),
      getIdTokenResult: vi.fn().mockResolvedValue({ claims: { role: "user" } }),
    });
    return () => {};
  },
  updateProfile: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../firebase", () => ({
  app: {},
  auth: {
    currentUser: {
      uid: "cust-crop-1",
      getIdToken: vi.fn().mockResolvedValue("token-crop"),
    },
  },
}));

import UserDashboard from "../pages/UserDashboard";

describe("Oversized profile photo cropping", () => {
  it("opens the Crop & Fit Photo dialog when an uploaded JPEG exceeds 2 MB", async () => {
    vi.spyOn(axios, "get").mockImplementation((url) => {
      if (url.includes("/users/profile")) {
        return Promise.resolve({
          data: { user: { name: "Buyer", email: "buyer@example.com", mobile: "+91 9876543210" } },
        });
      }
      return Promise.resolve({ data: { orders: [] } });
    });

    const originalFileReader = window.FileReader;
    class MockFileReader {
      readAsDataURL() {
        this.result = "data:image/jpeg;base64,AAAA";
        if (this.onloadend) this.onloadend();
      }
    }
    window.FileReader = MockFileReader;

    try {
      render(
        <MemoryRouter>
          <UserDashboard />
        </MemoryRouter>
      );

      const editBtn = await screen.findByRole("button", { name: /Edit Profile/i });
      fireEvent.click(editBtn);

      const fileInput = document.getElementById("profile-image-upload");
      expect(fileInput).toBeInTheDocument();

      const bigFile = new File([new Uint8Array(2.5 * 1024 * 1024)], "large-avatar.jpg", {
        type: "image/jpeg",
      });
      fireEvent.change(fileInput, { target: { files: [bigFile] } });

      expect(await screen.findByText(/Crop & Fit Photo/i)).toBeInTheDocument();
      expect(screen.getByText(/above the 2 MB limit/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Use Cropped Photo/i })).toBeInTheDocument();
      expect(screen.getByRole("slider", { name: /Zoom cropped photo/i })).toBeInTheDocument();
    } finally {
      window.FileReader = originalFileReader;
    }
  });
});
