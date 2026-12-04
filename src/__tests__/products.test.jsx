import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import axios from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../firebase", () => ({
  app: {},
  auth: { currentUser: null },
}));

import ProductCard from "../components/ProductCard";
import useStore from "../store/useStore";

describe("Shop All product listing, discovery, and states", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, "innerWidth", { writable: true, configurable: true, value: 1366 });
  });

  it("renders loading skeletons, product cards with real ratings, sold-out state, and Quick View modal", async () => {
    vi.spyOn(axios, "get").mockImplementation((url) => {
      if (url.includes("/products/categories")) {
        return Promise.resolve({ data: { categories: ["Electronics", "Home"] } });
      }
      if (url.includes("/products/p1/reviews")) {
        return Promise.resolve({
          data: { reviews: [{ userName: "Asha", rating: 5, comment: "Great!" }] },
        });
      }
      return Promise.resolve({
        data: {
          products: [
            {
              id: "p1",
              name: "Wireless Mouse",
              category: "Electronics",
              description: "Ergonomic silent mouse",
              price: 999,
              quantity: 5,
              averageRating: 4.8,
              reviewCount: 12,
            },
            {
              id: "p2",
              name: "Desk Lamp",
              category: "Home",
              description: "Warm LED lamp",
              price: 1499,
              quantity: 0,
              averageRating: 0,
              reviewCount: 0,
            },
          ],
        },
      });
    });

    render(
      <MemoryRouter>
        <ProductCard />
      </MemoryRouter>
    );

    expect(screen.getByLabelText("Loading products")).toBeInTheDocument();

    expect(await screen.findByText("Wireless Mouse")).toBeInTheDocument();
    expect(screen.getByText("₹999")).toBeInTheDocument();
    expect(screen.getByText("4.8 (12)")).toBeInTheDocument();
    expect(screen.getByText("Only 5 left")).toBeInTheDocument();
    expect(screen.getByText("Desk Lamp")).toBeInTheDocument();
    expect(screen.getByText("2 products available")).toBeInTheDocument();

    const addBtn = screen.getByRole("button", { name: "Add to Cart" });
    const soldOutBtn = screen.getByRole("button", { name: "Sold Out" });
    expect(addBtn).toBeEnabled();
    expect(soldOutBtn).toBeDisabled();

    // Open Quick View modal and check reviews load
    fireEvent.click(screen.getByRole("button", { name: /Quick view Wireless Mouse/i }));
    expect(await screen.findByText("Customer Reviews")).toBeInTheDocument();
    expect(await screen.findByText("Great!")).toBeInTheDocument();
  });

  it("supports search, category chips, sorting, filter sidebar, and clearing all filters", async () => {
    const getSpy = vi.spyOn(axios, "get").mockImplementation((url) => {
      if (url.includes("/products/categories")) {
        return Promise.resolve({ data: { categories: ["Electronics", "Home"] } });
      }
      return Promise.resolve({ data: { products: [] } });
    });

    render(
      <MemoryRouter>
        <ProductCard />
      </MemoryRouter>
    );

    // Empty catalogue state when no filters are active
    expect(await screen.findByText(/Our shelves are being restocked/i)).toBeInTheDocument();

    // Click category chip
    const electronicsChip = await screen.findByRole("button", { name: "Electronics" });
    fireEvent.click(electronicsChip);

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith(expect.stringContaining("category=Electronics"));
    });

    // Empty matching-filter state
    expect(await screen.findByText(/No products found matching your criteria\./i)).toBeInTheDocument();

    // Search submit
    const input = screen.getByLabelText("Search products");
    fireEvent.change(input, { target: { value: "mug" } });
    fireEvent.submit(input.closest("form"));

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith(expect.stringContaining("query=mug"));
    });

    // Sort select
    fireEvent.change(screen.getByLabelText("Sort products"), {
      target: { value: "price_asc" },
    });
    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith(expect.stringContaining("sortBy=price_asc"));
    });

    // Open desktop filter sidebar and reset via Clear All Filters
    fireEvent.click(screen.getByRole("button", { name: /^Filters/i }));
    expect(await screen.findByRole("complementary", { name: /Product filters/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Clear All Filters" }));
    await waitFor(() => {
      expect(input).toHaveValue("");
    });
  });

  it("renders friendly error state and retries on API failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const getSpy = vi.spyOn(axios, "get").mockImplementation((url) => {
      if (url.includes("/products/categories")) {
        return Promise.resolve({ data: { categories: [] } });
      }
      return Promise.reject(new Error("connect ECONNREFUSED"));
    });

    render(
      <MemoryRouter>
        <ProductCard />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Unable to load products/i)).toBeInTheDocument();
    expect(screen.queryByText(/ECONNREFUSED/i)).not.toBeInTheDocument();

    getSpy.mockResolvedValueOnce({
      data: {
        products: [{ id: "p3", name: "Ceramic Mug", price: 399, quantity: 10, description: "Matte mug" }],
      },
    });

    fireEvent.click(screen.getByRole("button", { name: /Try again/i }));
    expect(await screen.findByText("Ceramic Mug")).toBeInTheDocument();
  });

  it("shows quantity stepper and Go to Cart button when product is in cart, and disables + at limit", async () => {
    useStore.setState({
      cart: [
        { productId: "p-in-cart", name: "Ceramic Mug", price: 399, quantity: 1 },
        { productId: "p-at-limit", name: "Limited Vase", price: 899, quantity: 2 },
      ],
    });

    vi.spyOn(axios, "get").mockImplementation((url) => {
      if (url.includes("/products/categories")) {
        return Promise.resolve({ data: { categories: [] } });
      }
      return Promise.resolve({
        data: {
          products: [
            { id: "p-in-cart", name: "Ceramic Mug", price: 399, quantity: 5, description: "Matte mug" },
            { id: "p-at-limit", name: "Limited Vase", price: 899, quantity: 2, description: "Handcrafted vase" },
          ],
        },
      });
    });

    render(
      <MemoryRouter>
        <ProductCard />
      </MemoryRouter>
    );

    expect(await screen.findByText("1 in cart")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Increase quantity of Ceramic Mug/i })).toBeEnabled();
    expect(screen.getByRole("button", { name: /Decrease quantity of Ceramic Mug/i })).toBeEnabled();

    expect(screen.getByText("2 (Max)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Increase quantity of Limited Vase/i })).toBeDisabled();
    expect(screen.getAllByRole("button", { name: /Go to Cart/i })).toHaveLength(2);

    useStore.setState({ cart: [] });
  });
});
