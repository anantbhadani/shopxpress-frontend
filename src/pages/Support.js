import React, { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Alert,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  TextField,
} from "@mui/material";
import {
  FiArrowRight,
  FiChevronRight,
  FiHeadphones,
  FiSend,
} from "react-icons/fi";
import { toast } from "react-toastify";
import axios from "axios";
import { onIdTokenChanged } from "firebase/auth";
import { auth } from "../firebase";
import { API_URL } from "../config/env";
import { formatOrderStatusLabel } from "../utils/orderStatus";
import { subscribeSupportStream } from "../utils/supportStream";
import SupportTicketTree from "../components/SupportTicketTree";

const SUPPORT_CATEGORIES = [
  "Return / Refund Help",
  "Damaged or Wrong Item",
  "Delivery Issue",
  "Payment & Billing",
  "General Question",
];

const Support = () => {
  const location = useLocation();
  const [tickets, setTickets] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [sendingReplyId, setSendingReplyId] = useState(null);
  const [streamStatus, setStreamStatus] = useState("connecting");
  const [formState, setFormState] = useState({
    orderId: location.state?.orderId || "",
    category: location.state?.defaultCategory || SUPPORT_CATEGORIES[0],
    subject: location.state?.orderCode ? `Help with Order #${location.state.orderCode}` : "",
    message: "",
  });

  const loadData = useCallback(async (firebaseUser = auth?.currentUser) => {
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    try {
      const token = await firebaseUser.getIdToken();
      const headers = { Authorization: `Bearer ${token}` };
      const [ticketsRes, ordersRes] = await Promise.all([
        axios.get(`${API_URL}/support/my`, { headers }).catch(() => ({ data: { tickets: [] } })),
        axios.get(`${API_URL}/orders`, { headers }).catch(() => ({ data: { orders: [] } })),
      ]);
      setTickets(Array.isArray(ticketsRes.data?.tickets) ? ticketsRes.data.tickets : []);
      setOrders(Array.isArray(ordersRes.data?.orders) ? ordersRes.data.orders : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return undefined;
    }
    let stopStream = null;
    const unsubscribe = onIdTokenChanged(auth, async (firebaseUser) => {
      if (stopStream) {
        stopStream();
        stopStream = null;
      }
      await loadData(firebaseUser);
      if (firebaseUser) {
        stopStream = subscribeSupportStream({
          apiUrl: API_URL,
          getToken: () => firebaseUser.getIdToken(),
          onTickets: (liveTickets) => setTickets(liveTickets),
          onConnectionChange: (status) => setStreamStatus(status),
        });
      }
    });

    const handleVisibility = () => {
      if (!document.hidden && auth?.currentUser) {
        loadData(auth.currentUser);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", handleVisibility);
      if (stopStream) stopStream();
    };
  }, [loadData]);

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (formState.subject.trim().length < 3 || formState.message.trim().length < 5) {
      toast.error("Please enter a subject and a brief description (at least 5 characters).");
      return;
    }
    setSubmitting(true);
    try {
      const token = await auth?.currentUser?.getIdToken();
      await axios.post(
        `${API_URL}/support`,
        {
          orderId: formState.orderId,
          category: formState.category,
          subject: formState.subject.trim(),
          message: formState.message.trim(),
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success("Message sent to Customer Service!");
      setFormState((prev) => ({ ...prev, subject: "", message: "" }));
      await loadData(auth.currentUser);
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to send support message.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReply = async (ticketId) => {
    const text = (replyDrafts[ticketId] || "").trim();
    if (!text) return;
    setSendingReplyId(ticketId);
    try {
      const token = await auth?.currentUser?.getIdToken();
      await axios.post(
        `${API_URL}/support/${ticketId}/reply`,
        { text },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setReplyDrafts((prev) => ({ ...prev, [ticketId]: "" }));
      toast.success("Reply sent.");
      await loadData(auth.currentUser);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to send reply.");
      if (error.response?.status === 409 && auth?.currentUser) {
        loadData(auth.currentUser);
      }
    } finally {
      setSendingReplyId(null);
    }
  };

  if (loading) {
    return (
      <div className="page-shell" style={{ display: "grid", placeItems: "center", minHeight: "65vh" }}>
        <CircularProgress sx={{ color: "#ff633e" }} />
      </div>
    );
  }

  return (
    <div className="page-shell">
      <section className="page-hero">
        <div className="page-hero__orb" aria-hidden="true" />
        <div className="page-hero__grid" aria-hidden="true" />
        <div className="page-hero__inner">
          <nav className="page-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <FiChevronRight aria-hidden="true" />
            <Link to="/orders">My Orders</Link>
            <FiChevronRight aria-hidden="true" />
            <span aria-current="page">Customer Service</span>
          </nav>
          <div className="page-hero__row">
            <div>
              <span className="eyebrow eyebrow--dark">
                <span className="eyebrow-dot" /> 24/7 CUSTOMER CARE
              </span>
              <h1>
                Customer <em>Service</em>
              </h1>
              <p>Need help with a delivered product, return, or shipment? Start a conversation with our team.</p>
            </div>
            <Link to="/orders" className="sx-pill-btn sx-pill-btn--ghost">
              Back to My Orders <FiArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <div className="account-page">
        <div className="sx-account-grid">
          <section className="sx-card sx-card--pad" aria-label="New customer service request">
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
              <FiHeadphones color="#ff633e" size={20} aria-hidden="true" />
              <h2 style={{ fontFamily: "Manrope, sans-serif", fontSize: 20, fontWeight: 800, margin: 0 }}>
                Contact Support
              </h2>
            </div>
            <p style={{ margin: "0 0 16px", fontSize: 13, color: "#77716c" }}>
              Select an order (optional) and describe how we can help.
            </p>

            <form onSubmit={handleCreateTicket} style={{ display: "grid", gap: 14 }}>
              <FormControl fullWidth size="small">
                <InputLabel id="support-order-label" htmlFor="support-order-input">
                  Related Order (Optional)
                </InputLabel>
                <Select
                  labelId="support-order-label"
                  id="support-order"
                  label="Related Order (Optional)"
                  value={formState.orderId}
                  onChange={(e) => setFormState((prev) => ({ ...prev, orderId: e.target.value }))}
                  inputProps={{ id: "support-order-input" }}
                >
                  <MenuItem value="">General Inquiry (No specific order)</MenuItem>
                  {orders.map((ord) => (
                    <MenuItem key={ord.id} value={ord.id}>
                      #{ord.orderId || ord.id.slice(0, 8)} — ₹{Number(ord.total || 0).toFixed(2)} ({formatOrderStatusLabel(ord.status)})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl fullWidth size="small" required>
                <InputLabel id="support-category-label" htmlFor="support-category-input">
                  Topic
                </InputLabel>
                <Select
                  labelId="support-category-label"
                  id="support-category"
                  label="Topic"
                  value={formState.category}
                  onChange={(e) => setFormState((prev) => ({ ...prev, category: e.target.value }))}
                  inputProps={{ id: "support-category-input" }}
                >
                  {SUPPORT_CATEGORIES.map((cat) => (
                    <MenuItem key={cat} value={cat}>
                      {cat}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <TextField
                fullWidth
                required
                size="small"
                label="Subject"
                value={formState.subject}
                onChange={(e) => setFormState((prev) => ({ ...prev, subject: e.target.value }))}
                inputProps={{ maxLength: 150 }}
              />

              <TextField
                fullWidth
                required
                multiline
                rows={4}
                label="Message"
                placeholder="Tell us about your order, return question, or issue..."
                value={formState.message}
                onChange={(e) => setFormState((prev) => ({ ...prev, message: e.target.value }))}
                inputProps={{ maxLength: 2000 }}
              />

              <button
                type="submit"
                className="sx-pill-btn sx-pill-btn--accent"
                disabled={submitting}
                style={{ width: "100%" }}
              >
                <FiSend size={14} aria-hidden="true" />
                <span>{submitting ? "Sending..." : "Send to Customer Service"}</span>
              </button>
            </form>
          </section>

          <section className="sx-card sx-card--pad" aria-label="Support conversations">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <h2 style={{ fontFamily: "Manrope, sans-serif", fontSize: 20, fontWeight: 800, margin: 0 }}>
                  Your Support Conversations
                </h2>
                {streamStatus === "live" && (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      fontSize: 11,
                      fontWeight: 800,
                      color: "#1e6b34",
                      background: "#edf7ed",
                      padding: "3px 9px",
                      borderRadius: 99,
                    }}
                  >
                    <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#1e6b34" }} />
                    Live
                  </span>
                )}
              </div>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#77716c" }}>
                {tickets.length} {tickets.length === 1 ? "ticket" : "tickets"}
              </span>
            </div>

            {tickets.length === 0 ? (
              <Alert severity="info" sx={{ borderRadius: "14px" }}>
                No support conversations yet. Use the form to message ShopXpress Customer Service anytime.
              </Alert>
            ) : (
              <SupportTicketTree
                tickets={tickets}
                mode="customer"
                replyDrafts={replyDrafts}
                onReplyDraftChange={(ticketId, val) =>
                  setReplyDrafts((prev) => ({ ...prev, [ticketId]: val }))
                }
                sendingReplyId={sendingReplyId}
                onSendReply={handleSendReply}
              />
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default Support;
