import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CircularProgress } from "@mui/material";
import {
  FiArrowRight,
  FiChevronRight,
  FiHeadphones,
  FiPackage,
  FiRotateCcw,
  FiSearch,
  FiShoppingBag,
  FiUser,
} from "react-icons/fi";
import { toast } from "react-toastify";
import axios from "axios";
import { onIdTokenChanged } from "firebase/auth";
import { auth } from "../firebase";
import { API_URL } from "../config/env";
import ReturnOrderDialog from "../components/ReturnOrderDialog";
import {
  formatOrderStatusLabel,
  getOrderStatusClass,
  getReturnWindowStatus,
} from "../utils/orderStatus";
import { formatAdminOrderDate } from "../utils/shippingLabel";

const Orders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tabValue, setTabValue] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [returnOrderTarget, setReturnOrderTarget] = useState(null);
  const navigate = useNavigate();

  const loadOrders = useCallback(async (firebaseUser = auth?.currentUser) => {
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    try {
      const token = await firebaseUser.getIdToken();
      const response = await axios.get(`${API_URL}/orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const ordersData = [...(response.data.orders || [])];
      ordersData.sort((a, b) => {
        const dateA = a.createdAt?.toDate
          ? a.createdAt.toDate()
          : a.createdAt?._seconds
            ? new Date(a.createdAt._seconds * 1000)
            : new Date(a.createdAt || 0);
        const dateB = b.createdAt?.toDate
          ? b.createdAt.toDate()
          : b.createdAt?._seconds
            ? new Date(b.createdAt._seconds * 1000)
            : new Date(b.createdAt || 0);
        return dateB - dateA;
      });
      setOrders(ordersData);
    } catch (error) {
      console.error("Error loading orders:", error);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return undefined;
    }
    const unsubscribe = onIdTokenChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setLoading(false);
        return;
      }
      const tokenResult = await firebaseUser.getIdTokenResult();
      if (tokenResult.claims.role === "admin") {
        navigate("/admin-dashboard");
        return;
      }
      await loadOrders(firebaseUser);
    });
    return () => unsubscribe();
  }, [loadOrders, navigate]);

  useEffect(() => {
    if (!auth?.currentUser) return undefined;
    const interval = setInterval(() => loadOrders(auth.currentUser), 30000);
    const handleVisibilityChange = () => {
      if (!document.hidden && auth?.currentUser) {
        loadOrders(auth.currentUser);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [loadOrders]);

  const activeCount = orders.filter((o) =>
    ["pending", "processing", "shipped"].includes(o.status || "pending")
  ).length;
  const deliveredCount = orders.filter((o) => o.status === "delivered").length;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredOrders = orders.filter((order) => {
    const matchesTab =
      tabValue === 0
        ? true
        : tabValue === 1
          ? order.status === "pending" || order.status === "processing" || order.status === "shipped"
          : tabValue === 2
            ? order.status === "delivered"
            : tabValue === 3
              ? order.status === "return_requested" || order.status === "return_approved" || order.status === "returned" || order.status === "refunded" || order.status === "return_rejected"
              : order.status === "cancelled" || order.status === "failed";
    if (!matchesTab) return false;
    if (!normalizedQuery) return true;
    const idLabel = String(order.orderId || order.id || "").toLowerCase();
    const itemNames = (order.items || []).map((item) => String(item.name || "").toLowerCase()).join(" ");
    return idLabel.includes(normalizedQuery) || itemNames.includes(normalizedQuery);
  });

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
            <span aria-current="page">My Orders</span>
          </nav>
          <div className="page-hero__row">
            <div>
              <span className="eyebrow eyebrow--dark">
                <span className="eyebrow-dot" /> ORDER TRACKING & HISTORY
              </span>
              <h1>
                My <em>Orders</em>
              </h1>
              <p>Track active shipments, inspect item breakdowns, and manage recent orders.</p>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link to="/support" className="sx-pill-btn sx-pill-btn--ghost">
                <FiHeadphones aria-hidden="true" /> Customer Service
              </Link>
              <Link to="/user-dashboard" className="sx-pill-btn sx-pill-btn--ghost">
                <FiUser aria-hidden="true" /> Account Details
              </Link>
              <Link to="/products" className="sx-pill-btn sx-pill-btn--accent">
                Shop Products <FiArrowRight aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="account-page" style={{ display: "grid", gap: 22 }}>
        <section className="sx-kpi-grid" aria-label="Order summary">
          <div className="sx-kpi-card">
            <span>Total Orders</span>
            <strong>{orders.length}</strong>
          </div>
          <div className="sx-kpi-card">
            <span>In Progress</span>
            <strong>{activeCount}</strong>
          </div>
          <div className="sx-kpi-card">
            <span>Delivered</span>
            <strong>{deliveredCount}</strong>
          </div>
        </section>

        <section className="sx-card sx-card--pad" aria-label="Order history list">
          <div className="sx-orders-toolbar">
            <div>
              <h2 style={{ fontFamily: "Manrope, sans-serif", fontSize: 22, fontWeight: 800, margin: "0 0 4px" }}>
                Order History
              </h2>
              <p style={{ margin: 0, fontSize: 13, color: "#77716c" }}>
                Showing {filteredOrders.length} of {orders.length} {orders.length === 1 ? "order" : "orders"}
              </p>
            </div>
            <label className="sx-orders-search">
              <FiSearch color="#77716c" aria-hidden="true" />
              <input
                type="search"
                placeholder="Search order ID or item..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search orders by ID or item"
              />
            </label>
          </div>

          <div className="sx-tabs" role="tablist" aria-label="Order status filter">
            {["All Orders", "In Progress", "Delivered", "Returns", "Cancelled/Failed"].map((label, idx) => (
              <button
                key={label}
                type="button"
                role="tab"
                aria-selected={tabValue === idx}
                className={`sx-tab ${tabValue === idx ? "is-active" : ""}`}
                onClick={() => setTabValue(idx)}
              >
                {label}
              </button>
            ))}
          </div>

          {filteredOrders.length === 0 ? (
            <div style={{ textAlign: "center", padding: "48px 16px" }}>
              <div
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: "50%",
                  background: "#f5eee4",
                  color: "#ff633e",
                  display: "grid",
                  placeItems: "center",
                  margin: "0 auto 14px",
                  fontSize: 24,
                }}
              >
                {orders.length === 0 ? <FiShoppingBag /> : <FiPackage />}
              </div>
              <h3 style={{ fontFamily: "Manrope, sans-serif", fontSize: 19, fontWeight: 800, margin: "0 0 8px" }}>
                {orders.length === 0 ? "No orders placed yet" : "No matching orders"}
              </h3>
              <p style={{ color: "#77716c", fontSize: 13, margin: "0 0 22px" }}>
                {orders.length === 0
                  ? "When you place an order, you can track its delivery status right here."
                  : "Try clearing your search or switching status filter tabs."}
              </p>
              {orders.length === 0 ? (
                <button
                  type="button"
                  className="sx-pill-btn sx-pill-btn--accent"
                  onClick={() => navigate("/products")}
                >
                  Start Shopping
                </button>
              ) : (
                <button
                  type="button"
                  className="sx-pill-btn sx-pill-btn--ghost"
                  onClick={() => {
                    setTabValue(0);
                    setSearchQuery("");
                  }}
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="sx-table-wrap">
              <table className="sx-table">
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Date</th>
                    <th>Items</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((order) => (
                    <tr key={order.id}>
                      <td style={{ fontWeight: 800 }}>#{order.orderId || order.id.slice(0, 8)}</td>
                      <td>{formatAdminOrderDate(order.createdAt)}</td>
                      <td>{order.items?.length || 0} items</td>
                      <td style={{ fontWeight: 700 }}>₹{Number(order.total || 0).toFixed(2)}</td>
                      <td>
                        <span className={getOrderStatusClass(order.status)}>
                          {formatOrderStatusLabel(order.status)}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="sx-pill-btn sx-pill-btn--ghost"
                            style={{ padding: "6px 14px", fontSize: 12 }}
                            onClick={() => navigate(`/orders/${order.id}`)}
                          >
                            View
                          </button>
                          {order.status === "delivered" && getReturnWindowStatus(order).eligible && (
                            <button
                              type="button"
                              className="sx-pill-btn sx-pill-btn--accent"
                              style={{ padding: "6px 14px", fontSize: 12 }}
                              onClick={(e) => {
                                e.currentTarget.blur();
                                setReturnOrderTarget(order);
                              }}
                            >
                              <FiRotateCcw size={12} aria-hidden="true" /> Return
                            </button>
                          )}
                          {["delivered", "return_requested", "return_approved"].includes(order.status) && (
                            <button
                              type="button"
                              className="sx-pill-btn sx-pill-btn--ghost"
                              style={{ padding: "6px 14px", fontSize: 12 }}
                              onClick={() =>
                                navigate("/support", {
                                  state: {
                                    orderId: order.id,
                                    orderCode: order.orderId || order.id.slice(0, 8),
                                    defaultCategory: "Return / Refund Help",
                                  },
                                })
                              }
                            >
                              <FiHeadphones size={12} aria-hidden="true" /> Help
                            </button>
                          )}
                          {(order.status === "pending" || order.status === "processing") && (
                            <button
                              type="button"
                              className="sx-pill-btn sx-pill-btn--danger"
                              style={{ padding: "6px 14px", fontSize: 12 }}
                              onClick={async () => {
                                if (window.confirm("Are you sure you want to cancel this order?")) {
                                  try {
                                    const token = await auth.currentUser?.getIdToken();
                                    await axios.post(
                                      `${API_URL}/orders/${order.id}/cancel`,
                                      {},
                                      { headers: { Authorization: `Bearer ${token}` } }
                                    );
                                    toast.success("Order cancelled successfully!");
                                    await loadOrders(auth.currentUser);
                                  } catch (error) {
                                    console.error("Error cancelling order:", error);
                                    toast.error(error.response?.data?.message || "Failed to cancel order.");
                                  }
                                }
                              }}
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <ReturnOrderDialog
        open={Boolean(returnOrderTarget)}
        order={returnOrderTarget}
        onClose={() => setReturnOrderTarget(null)}
        onSuccess={() => loadOrders(auth?.currentUser)}
      />
    </div>
  );
};

export default Orders;
