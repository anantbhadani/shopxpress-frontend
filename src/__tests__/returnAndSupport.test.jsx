import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import axios from "axios";
import { describe, expect, it, vi } from "vitest";

vi.mock("firebase/auth", () => ({
  onIdTokenChanged: (_auth, cb) => {
    cb({
      uid: "cust-ret-1",
      email: "buyer@example.com",
      displayName: "Buyer",
      getIdToken: vi.fn().mockResolvedValue("token-ret"),
    });
    return () => {};
  },
}));

vi.mock("../firebase", () => ({
  app: {},
  auth: {
    currentUser: {
      uid: "cust-ret-1",
      getIdToken: vi.fn().mockResolvedValue("token-ret"),
    },
  },
}));

import OrderDetail from "../pages/OrderDetail";
import Support from "../pages/Support";
import { subscribeSupportStream } from "../utils/supportStream";

describe("Delivered order return and customer service workflows", () => {
  it("allows requesting a return on a delivered order and displays Customer Service shortcut", async () => {
    vi.spyOn(axios, "get").mockResolvedValue({
      data: {
        order: {
          id: "ord-deliv-1",
          orderId: "SX-DEL-101",
          status: "delivered",
          total: 1499,
          subtotal: 1317.27,
          tax: 131.73,
          shipping: 50,
          createdAt: { _seconds: 1733220000 },
          items: [{ name: "Desk Lamp", quantity: 1, price: 1317.27, subtotal: 1317.27 }],
          shippingAddress: {
            fullName: "Buyer",
            address: "12 Main St",
            city: "Bengaluru",
            state: "Karnataka",
            zipCode: "560038",
            phone: "9876543210",
          },
        },
      },
    });
    const postSpy = vi.spyOn(axios, "post").mockResolvedValueOnce({
      data: { message: "Return request submitted successfully." },
    });

    render(
      <MemoryRouter initialEntries={["/orders/ord-deliv-1"]}>
        <Routes>
          <Route path="/orders/:orderId" element={<OrderDetail />} />
        </Routes>
      </MemoryRouter>
    );

    const returnBtn = await screen.findByRole("button", { name: /Request Return/i });
    expect(screen.getByRole("button", { name: /Customer Service/i })).toBeInTheDocument();

    fireEvent.click(returnBtn);
    expect(await screen.findByText(/Request Return \(#SX-DEL-101\)/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Additional Details/i), {
      target: { value: "Switch arrived loose" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Submit Return Request/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        expect.stringContaining("/orders/ord-deliv-1/return"),
        expect.objectContaining({
          reason: "Damaged or defective item",
          preferredResolution: "refund",
          comments: "Switch arrived loose",
        }),
        expect.any(Object)
      );
    });
  });

  it("renders Support conversations and submits a new customer service ticket", async () => {
    vi.spyOn(axios, "get").mockImplementation((url) => {
      if (url.includes("/support/my")) {
        return Promise.resolve({
          data: {
            tickets: [
              {
                id: "t-1",
                subject: "Return pickup schedule",
                category: "Return / Refund Help",
                status: "in_progress",
                createdAt: { _seconds: 1733220000 },
                messages: [
                  { senderRole: "customer", text: "When will courier pick up my parcel?" },
                  { senderRole: "admin", text: "Courier pickup is scheduled for tomorrow morning." },
                ],
              },
            ],
          },
        });
      }
      return Promise.resolve({ data: { orders: [] } });
    });

    const postSpy = vi.spyOn(axios, "post").mockResolvedValueOnce({
      data: { message: "Support request submitted successfully." },
    });

    render(
      <MemoryRouter>
        <Support />
      </MemoryRouter>
    );

    expect(await screen.findByText("Return pickup schedule")).toBeInTheDocument();
    expect(screen.getByText(/Courier pickup is scheduled for tomorrow morning\./i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Subject/i), {
      target: { value: "Need invoice copy" },
    });
    fireEvent.change(screen.getByLabelText(/^Message/i), {
      target: { value: "Please share my GST invoice for order #SX-DEL-101." },
    });
    fireEvent.click(screen.getByRole("button", { name: /Send to Customer Service/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        expect.stringContaining("/support"),
        expect.objectContaining({
          subject: "Need invoice copy",
        }),
        expect.any(Object)
      );
    });
  });

  it("streams real-time support ticket updates from SSE chunks without page reload", async () => {
    const encoder = new TextEncoder();
    const ssePayload =
      'event: tickets\ndata: {"tickets":[{"id":"t-live","subject":"Live Refund Chat","status":"open","messages":[{"senderRole":"admin","text":"Refund approved!"}]}]}\n\n';
    let readStep = 0;

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: true,
      body: {
        getReader: () => ({
          read: async () => {
            if (readStep === 0) {
              readStep += 1;
              return { done: false, value: encoder.encode(ssePayload) };
            }
            return { done: true, value: undefined };
          },
        }),
      },
    });

    const received = [];
    const statuses = [];
    const unsubscribe = subscribeSupportStream({
      apiUrl: "http://localhost:5000/api",
      getToken: async () => "token-live",
      onTickets: (tickets) => received.push(tickets),
      onConnectionChange: (status) => statuses.push(status),
    });

    await waitFor(() => {
      expect(received.length).toBe(1);
    });
    expect(statuses).toContain("live");
    expect(received[0][0].subject).toBe("Live Refund Chat");
    expect(received[0][0].messages[0].text).toBe("Refund approved!");
    unsubscribe();
  });

  it("locks messaging and hides the reply input once a support ticket is resolved or closed", async () => {
    vi.spyOn(axios, "get").mockImplementation((url) => {
      if (url.includes("/support/my")) {
        return Promise.resolve({
          data: {
            tickets: [
              {
                id: "t-closed",
                subject: "Issue Solved Ticket",
                category: "Delivery Issue",
                status: "resolved",
                createdAt: { _seconds: 1733220000 },
                messages: [
                  { senderRole: "customer", text: "Parcel not received yet." },
                  { senderRole: "admin", text: "Issue resolved and status updated." },
                ],
              },
            ],
          },
        });
      }
      return Promise.resolve({ data: { orders: [] } });
    });

    render(
      <MemoryRouter>
        <Support />
      </MemoryRouter>
    );

    expect(await screen.findByText("Issue Solved Ticket")).toBeInTheDocument();
    expect(screen.getByText("Resolved (Closed)")).toBeInTheDocument();
    expect(
      screen.getByText(/has been marked as resolved & closed\./i)
    ).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Write a follow-up message...")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Reply$/i })).not.toBeInTheDocument();
  });

  it("groups chats into parent issue types with child Ticket IDs and filters by Ticket ID", async () => {
    vi.spyOn(axios, "get").mockImplementation((url) => {
      if (url.includes("/support/my")) {
        return Promise.resolve({
          data: {
            tickets: [
              {
                id: "dmg12345",
                ticketCode: "TKT-DMG123",
                subject: "Broken mug arrived",
                category: "Damaged or Wrong Item",
                status: "open",
                createdAt: { _seconds: 1733225000 },
                messages: [{ senderRole: "customer", text: "The mug handle is cracked." }],
              },
              {
                id: "dlv98765",
                ticketCode: "TKT-DLV987",
                subject: "Courier delay",
                category: "Delivery Issue",
                status: "closed",
                createdAt: { _seconds: 1733220000 },
                messages: [{ senderRole: "admin", text: "Courier delivered the parcel." }],
              },
            ],
          },
        });
      }
      return Promise.resolve({ data: { orders: [] } });
    });

    render(
      <MemoryRouter>
        <Support />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("region", { name: "Issue group Damaged or Wrong Item" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Issue group Delivery Issue" })
    ).toBeInTheDocument();
    expect(screen.getByText("TKT-DMG123")).toBeInTheDocument();
    expect(screen.getByText("TKT-DLV987")).toBeInTheDocument();
    // Open child chat starts expanded while secondary closed child starts collapsed
    expect(screen.getByText("The mug handle is cracked.")).toBeInTheDocument();
    expect(screen.queryByText("Courier delivered the parcel.")).not.toBeInTheDocument();

    // Filter by Ticket ID
    fireEvent.change(screen.getByLabelText(/Search tickets by Ticket ID/i), {
      target: { value: "TKT-DLV987" },
    });

    expect(screen.queryByText("TKT-DMG123")).not.toBeInTheDocument();
    expect(screen.getByText("TKT-DLV987")).toBeInTheDocument();
    expect(screen.getByText("Courier delivered the parcel.")).toBeInTheDocument();
  });

  it("supports partial item selection, COD UPI refund payout details, and renders the Return & Refund Tracker", async () => {
    vi.spyOn(axios, "get").mockResolvedValue({
      data: {
        order: {
          id: "ord-partial-1",
          orderId: "SX-PART-7",
          status: "delivered",
          deliveredAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
          total: 2250,
          subtotal: 2000,
          tax: 200,
          shipping: 50,
          createdAt: { _seconds: 1733220000 },
          items: [
            { productId: "p-1", name: "Ceramic Vase", quantity: 1, price: 1200, subtotal: 1200 },
            { productId: "p-2", name: "Table Mat", quantity: 1, price: 800, subtotal: 800 },
          ],
          shippingAddress: {
            fullName: "Buyer",
            address: "12 Main St",
            city: "Bengaluru",
            state: "Karnataka",
            zipCode: "560038",
            phone: "9876543210",
          },
        },
      },
    });
    const postSpy = vi.spyOn(axios, "post").mockResolvedValueOnce({
      data: { message: "Return request submitted successfully." },
    });

    render(
      <MemoryRouter initialEntries={["/orders/ord-partial-1"]}>
        <Routes>
          <Route path="/orders/:orderId" element={<OrderDetail />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(await screen.findByRole("button", { name: /Request Return/i }));
    expect(await screen.findByText(/5 days remaining/i)).toBeInTheDocument();

    // Uncheck the second item for a partial return
    const matCheckbox = screen.getByLabelText(/Table Mat/i);
    fireEvent.click(matCheckbox);

    fireEvent.change(screen.getByLabelText(/UPI ID \(optional\)/i), {
      target: { value: "anant@okaxis" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Submit Return Request/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        expect.stringContaining("/orders/ord-partial-1/return"),
        expect.objectContaining({
          returnItems: [{ productId: "p-1", quantity: 1 }],
          refundMethod: "upi",
          refundDestination: "anant@okaxis",
        }),
        expect.any(Object)
      );
    });
  });

  it("renders Return & Refund Tracker timeline and hides Request Return after the 7-day window expires", async () => {
    vi.spyOn(axios, "get")
      .mockResolvedValueOnce({
        data: {
          order: {
            id: "ord-tracked-1",
            orderId: "SX-TRK-9",
            status: "returned",
            total: 1499,
            subtotal: 1317.27,
            tax: 131.73,
            shipping: 50,
            createdAt: { _seconds: 1733220000 },
            items: [{ productId: "p-1", name: "Desk Lamp", quantity: 1, price: 1317.27 }],
            shippingAddress: {
              fullName: "Buyer",
              address: "12 Main St",
              city: "Bengaluru",
              state: "Karnataka",
              zipCode: "560038",
              phone: "9876543210",
            },
            returnRequest: {
              returnCode: "RET-SXTRK9",
              reason: "Damaged or defective item",
              preferredResolution: "refund",
              refundAmount: 1499,
              refundMethod: "upi",
              refundDestination: "anant@okaxis",
              refundStatus: "completed",
              refundReference: "UTR88990011",
              items: [{ productId: "p-1", name: "Desk Lamp", quantity: 1 }],
            },
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          order: {
            id: "ord-expired-1",
            orderId: "SX-OLD-1",
            status: "delivered",
            deliveredAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
            total: 550,
            subtotal: 500,
            tax: 0,
            shipping: 50,
            createdAt: { _seconds: 1731220000 },
            items: [{ productId: "p-9", name: "Notebook", quantity: 1, price: 500 }],
            shippingAddress: { fullName: "Buyer", address: "12 Main St", city: "Bengaluru", state: "Karnataka", zipCode: "560038", phone: "9876543210" },
          },
        },
      });

    const { unmount } = render(
      <MemoryRouter initialEntries={["/orders/ord-tracked-1"]}>
        <Routes>
          <Route path="/orders/:orderId" element={<OrderDetail />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(/Return & Refund Tracker/i)).toBeInTheDocument();
    expect(screen.getByText("RET-SXTRK9")).toBeInTheDocument();
    expect(screen.getByText(/4\. Refund: Refund Completed/i)).toBeInTheDocument();
    expect(screen.getByText(/UTR88990011/i)).toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter initialEntries={["/orders/ord-expired-1"]}>
        <Routes>
          <Route path="/orders/:orderId" element={<OrderDetail />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(/#SX-OLD-1/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Request Return/i })).not.toBeInTheDocument();
  });
});
