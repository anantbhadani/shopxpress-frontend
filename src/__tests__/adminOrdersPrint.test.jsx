import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import axios from "axios";
import { describe, expect, it, vi } from "vitest";

vi.mock("firebase/auth", () => ({
  onAuthStateChanged: (_auth, callback) => {
    callback({
      uid: "admin-orders-1",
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
  auth: { currentUser: { uid: "admin-orders-1", getIdToken: vi.fn().mockResolvedValue("admin-token") } },
}));

import AdminPage from "../pages/AdminPage";
import { buildPrintableLabelHtml } from "../utils/shippingLabel";
import { generateQrMatrix } from "../utils/qrCode";

describe("Admin order dates and printable shipping sticker", () => {
  it("formats serialized Firestore timestamps without Invalid Date and opens the courier sticker preview", async () => {
    const sampleOrder = {
      id: "ord-live-01",
      orderId: "SX-2026-009",
      createdAt: { _seconds: 1733220000, _nanoseconds: 0 },
      total: 11050,
      paymentMethod: "cod",
      status: "pending",
      items: [{ name: "Test Product", quantity: 1, price: 10000, subtotal: 10000 }],
      shippingAddress: {
        fullName: "Anant Bhadani",
        address: "Indiranagar, Bengaluru",
        city: "Bengaluru",
        state: "Karnataka",
        country: "India",
        zipCode: "560038",
        phone: "9876543210",
      },
    };

    vi.spyOn(axios, "get").mockImplementation((url) => {
      if (url.includes("/orders/admin/all")) {
        return Promise.resolve({ data: { orders: [sampleOrder] } });
      }
      return Promise.resolve({ data: { products: [] } });
    });

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>
    );

    const ordersTab = await screen.findByRole("tab", { name: /Orders/i });
    fireEvent.click(ordersTab);

    expect(await screen.findByText("Anant Bhadani")).toBeInTheDocument();
    expect(screen.queryByText(/Invalid Date/i)).not.toBeInTheDocument();

    const statusSelect = screen.getByRole("combobox", { name: /Order status for SX-2026-009/i });
    fireEvent.mouseDown(statusSelect);
    expect(await screen.findByRole("option", { name: "Processing" })).not.toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("option", { name: "Cancelled" })).not.toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("option", { name: "Shipped" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("option", { name: "Delivered" })).toHaveAttribute("aria-disabled", "true");
    fireEvent.keyDown(document.activeElement, { key: "Escape" });

    const printBtn = screen.getByRole("button", { name: /Print Label/i });
    fireEvent.click(printBtn);

    expect(await screen.findByText(/Courier Shipping Sticker/i)).toBeInTheDocument();
    expect(screen.getByText(/ORDER #SX-2026-009/i)).toBeInTheDocument();
    expect(screen.getByText(/PIN: 560038/i)).toBeInTheDocument();
    expect(screen.getByText(/COLLECT: ₹11050\.00/i)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Payment QR code for order SX-2026-009/i })).toBeInTheDocument();
    expect(screen.getByText(/SCAN TO PAY/i)).toBeInTheDocument();
    expect(screen.getByText(/FROM \(SENDER \/ RETURN ADDRESS\)/i)).toBeInTheDocument();
    expect(screen.getByText(/ShopXpress Fulfillment Hub/i)).toBeInTheDocument();

    const matrix = generateQrMatrix("SHOPXPRESS|ORDER:SX-2026-009|AMT:INR 11050.00|COD");
    expect(matrix.length).toBeGreaterThanOrEqual(21);
    expect(matrix[0][0]).toBe(1);
    expect(matrix[3][3]).toBe(1);
    expect(matrix[1][1]).toBe(0);

    const html = buildPrintableLabelHtml(sampleOrder);
    expect(html).toContain("COURIER STICKER");
    expect(html).toContain("SCAN TO PAY");
    expect(html).toContain("FROM (SENDER / RETURN ADDRESS)");
    expect(html).toContain("ShopXpress Fulfillment Hub");
    expect(html).toContain('shape-rendering="crispEdges"');
    expect(html).toContain("Anant Bhadani");
    expect(html).toContain("560038");
    expect(html).not.toContain("Invalid Date");
  });

  it("allows admin to roll back a delivered order to Shipped directly from Customer Service Inbox", async () => {
    vi.spyOn(axios, "get").mockImplementation((url) => {
      if (url.includes("/orders/admin/all")) {
        return Promise.resolve({
          data: {
            orders: [
              {
                id: "ord-deliv-fix",
                orderId: "SX-FIX-22",
                createdAt: { _seconds: 1733220000 },
                total: 2500,
                paymentMethod: "cod",
                status: "delivered",
                items: [{ name: "Lamp", quantity: 1 }],
                shippingAddress: { fullName: "Anant Bhadani" },
              },
            ],
          },
        });
      }
      if (url.includes("/support/admin/all")) {
        return Promise.resolve({
          data: {
            tickets: [
              {
                id: "tkt-1",
                subject: "Help with Order #SX-FIX-22",
                category: "Delivery Issue",
                orderId: "ord-deliv-fix",
                orderCode: "SX-FIX-22",
                status: "open",
                userName: "Anant Bhadani",
                createdAt: { _seconds: 1733220000 },
                messages: [{ senderRole: "customer", text: "Not received yet." }],
              },
            ],
          },
        });
      }
      return Promise.resolve({ data: { products: [] } });
    });

    const putSpy = vi.spyOn(axios, "put").mockResolvedValue({ data: { message: "Updated" } });

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>
    );

    const supportTab = await screen.findByRole("tab", { name: /Customer Service/i });
    fireEvent.click(supportTab);

    const linkedOrderSelect = await screen.findByRole("combobox", {
      name: /Order status for ticket order SX-FIX-22/i,
    });
    expect(linkedOrderSelect).not.toHaveAttribute("aria-disabled", "true");
    fireEvent.mouseDown(linkedOrderSelect);
    const shippedOpt = await screen.findByRole("option", { name: "Order: Shipped" });
    expect(shippedOpt).not.toHaveAttribute("aria-disabled", "true");
    fireEvent.click(shippedOpt);

    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith(
        expect.stringContaining("/orders/ord-deliv-fix/status"),
        { status: "shipped" },
        expect.any(Object)
      );
    });
  });

  it("allows admin to advance a returned order to Refunded or adjust status from Update Status dropdown", async () => {
    vi.spyOn(axios, "get").mockImplementation((url) => {
      if (url.includes("/orders/admin/all")) {
        return Promise.resolve({
          data: {
            orders: [
              {
                id: "ord-ret-1",
                orderId: "SX-RET-99",
                createdAt: { _seconds: 1733220000 },
                total: 1200,
                paymentMethod: "cod",
                status: "returned",
                items: [{ name: "Mug", quantity: 1 }],
                shippingAddress: { fullName: "Anant Bhadani" },
              },
            ],
          },
        });
      }
      return Promise.resolve({ data: { products: [], tickets: [] } });
    });

    const putSpy = vi.spyOn(axios, "put").mockResolvedValue({ data: { message: "Updated" } });

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>
    );

    fireEvent.click(await screen.findByRole("tab", { name: /Orders/i }));

    const statusSelect = await screen.findByRole("combobox", {
      name: /Order status for SX-RET-99/i,
    });
    expect(statusSelect).not.toHaveAttribute("aria-disabled", "true");
    fireEvent.mouseDown(statusSelect);
    const refundedOpt = await screen.findByRole("option", { name: "Refunded (Payout Completed)" });
    expect(refundedOpt).not.toHaveAttribute("aria-disabled", "true");
    fireEvent.click(refundedOpt);

    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith(
        expect.stringContaining("/orders/ord-ret-1/status"),
        { status: "refunded" },
        expect.any(Object)
      );
    });
  });
});
