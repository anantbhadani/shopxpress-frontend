import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../firebase", () => ({
  app: {},
  auth: {
    currentUser: {
      uid: "cust-chk-1",
      getIdToken: vi.fn().mockResolvedValue("token-chk"),
    },
  },
}));

import Checkout from "../pages/Checkout";
import useStore from "../store/useStore";

describe("Checkout shipping address controls", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    useStore.setState({ cart: [] });
  });

  it("renders Country & State dropdowns and auto-fills address from 6-digit PIN code", async () => {
    useStore.setState({
      cart: [{ productId: "p1", name: "Ceramic Mug", price: 499, quantity: 1 }],
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: true,
      json: async () => [
        {
          Status: "Success",
          PostOffice: [
            {
              Name: "Indiranagar",
              District: "Bengaluru",
              State: "Karnataka",
              Country: "India",
            },
          ],
        },
      ],
    });

    render(
      <MemoryRouter>
        <Checkout />
      </MemoryRouter>
    );

    expect(screen.getByRole("combobox", { name: /Country/i })).toHaveTextContent("India");
    expect(screen.getByRole("combobox", { name: /State/i })).toBeInTheDocument();

    document.querySelectorAll("label[for]").forEach((labelEl) => {
      const targetId = labelEl.getAttribute("for");
      expect(document.getElementById(targetId)).not.toBeNull();
    });

    const pinInput = screen.getByLabelText(/PIN code/i);
    fireEvent.change(pinInput, { target: { value: "560038" } });

    await waitFor(() => {
      expect(screen.getByLabelText(/Street address/i)).toHaveValue("Indiranagar, Bengaluru");
    });
    expect(screen.getByLabelText(/City/i)).toHaveValue("Bengaluru");
    expect(screen.getByRole("combobox", { name: /State/i })).toHaveTextContent("Karnataka");
  });
});
