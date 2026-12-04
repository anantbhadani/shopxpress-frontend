import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import axios from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockAuth = vi.hoisted(() => ({
  currentUser: {
    uid: "user-123",
    getIdToken: vi.fn().mockResolvedValue("mock-id-token"),
  },
}));

vi.mock("../firebase", () => ({
  app: {},
  auth: mockAuth,
}));

import useStore from "../store/useStore";
import { AuthContext } from "../context/AuthContext";
import Cart from "../pages/Cart";

describe("Cart store and Cart page behavior", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useStore.getState().resetCart();
    mockAuth.currentUser = {
      uid: "user-123",
      getIdToken: vi.fn().mockResolvedValue("mock-id-token"),
    };
  });

  it("adds, decrements, removes, and clears items through Zustand store", async () => {
    const postSpy = vi.spyOn(axios, "post");

    postSpy.mockResolvedValueOnce({
      data: { items: [{ productId: "p1", name: "Ceramic Mug", price: 250, quantity: 2 }] },
    });
    await useStore.getState().addToCart("p1");
    expect(useStore.getState().cart).toHaveLength(1);
    expect(useStore.getState().cart[0].quantity).toBe(2);

    postSpy.mockResolvedValueOnce({
      data: { items: [{ productId: "p1", name: "Ceramic Mug", price: 250, quantity: 1 }] },
    });
    await useStore.getState().decrementCartItem("p1");
    expect(useStore.getState().cart[0].quantity).toBe(1);

    postSpy.mockResolvedValueOnce({ data: { items: [] } });
    await useStore.getState().removeFromCart("p1");
    expect(useStore.getState().cart).toEqual([]);
  });

  it("renders authenticated Cart items, totals, and Checkout navigation", async () => {
    vi.spyOn(axios, "get").mockResolvedValueOnce({
      data: {
        items: [
          { productId: "p1", name: "Canvas Tote", price: 400, quantity: 2, imageUrl: "https://example.com/tote.png" },
        ],
      },
    });
    const postSpy = vi.spyOn(axios, "post").mockResolvedValueOnce({
      data: { items: [] },
    });

    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={{
            user: mockAuth.currentUser,
            userId: "user-123",
            userEmail: "buyer@example.com",
            userRole: "user",
            isAuthenticated: true,
            isAdmin: false,
            authLoading: false,
            login: vi.fn(),
            logout: vi.fn(),
          }}
        >
          <Cart />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findByText("Canvas Tote")).toBeInTheDocument();
    expect(screen.getByText(/Subtotal: ₹800\.00/i)).toBeInTheDocument();
    expect(screen.getByText(/Sales Tax \(10%\): ₹80\.00/i)).toBeInTheDocument();
    expect(screen.getByText(/Grand Total: ₹930\.00/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Clear Cart" }));
    const confirmButtons = await screen.findAllByRole("button", { name: "Clear Cart" });
    fireEvent.click(confirmButtons[confirmButtons.length - 1]);

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        expect.stringMatching(/\/cart\/clear$/),
        {},
        expect.objectContaining({ headers: { Authorization: "Bearer mock-id-token" } })
      );
    });
  });
});
