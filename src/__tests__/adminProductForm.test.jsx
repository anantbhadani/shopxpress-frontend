import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import axios from "axios";
import { describe, expect, it, vi } from "vitest";

vi.mock("firebase/auth", () => ({
  onAuthStateChanged: (_auth, callback) => {
    callback({
      uid: "admin-1",
      email: "admin@example.com",
      getIdToken: vi.fn().mockResolvedValue("admin-token"),
    });
    return () => {};
  },
  getIdTokenResult: vi.fn().mockResolvedValue({ claims: { role: "admin" } }),
  signOut: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../firebase", () => ({
  app: {},
  auth: { currentUser: { uid: "admin-1", getIdToken: vi.fn().mockResolvedValue("admin-token") } },
}));

import AdminPage from "../pages/AdminPage";

describe("Admin product form controls", () => {
  it("renders Category as a dropdown menu and blocks negative Price and Quantity values", async () => {
    vi.spyOn(axios, "get").mockImplementation((url) => {
      if (url.includes("/products")) {
        return Promise.resolve({
          data: {
            products: [
              {
                id: "p-1",
                name: "Desk Lamp",
                category: "Home & Living",
                price: 1200,
                quantity: 5,
                description: "Warm lamp",
              },
            ],
          },
        });
      }
      return Promise.resolve({ data: { orders: [] } });
    });

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>
    );

    const addButton = await screen.findByRole("button", { name: /Add Product/i });
    fireEvent.click(addButton);

    const categorySelect = await screen.findByRole("combobox", { name: /Category/i });
    expect(categorySelect).toBeInTheDocument();

    document.querySelectorAll("label[for]").forEach((labelEl) => {
      const targetId = labelEl.getAttribute("for");
      expect(document.getElementById(targetId)).not.toBeNull();
    });

    fireEvent.mouseDown(categorySelect);
    expect(await screen.findByRole("option", { name: "Electronics" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Fashion" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: "Electronics" }));

    const priceInput = screen.getByLabelText(/Price/i);
    const quantityInput = screen.getByLabelText(/Quantity/i);
    expect(priceInput).toHaveAttribute("min", "0.01");
    expect(quantityInput).toHaveAttribute("min", "0");

    fireEvent.change(priceInput, { target: { value: "-25" } });
    expect(priceInput).toHaveValue(null);

    fireEvent.change(quantityInput, { target: { value: "-3" } });
    expect(quantityInput).toHaveValue(null);

    fireEvent.change(priceInput, { target: { value: "499" } });
    fireEvent.change(quantityInput, { target: { value: "10" } });
    expect(priceInput).toHaveValue(499);
    expect(quantityInput).toHaveValue(10);
  });
});
