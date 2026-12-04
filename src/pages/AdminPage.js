import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getIdTokenResult, onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "../firebase";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import {
  FiEdit2,
  FiHeadphones,
  FiLogOut,
  FiPackage,
  FiPlus,
  FiPrinter,
  FiRefreshCw,
  FiShoppingBag,
  FiTrash2,
} from "react-icons/fi";
import { toast } from "react-toastify";
import axios from "axios";
import BrandLogo from "../components/BrandLogo";
import ShippingLabelDialog from "../components/ShippingLabelDialog";
import SupportTicketTree from "../components/SupportTicketTree";
import {
  formatOrderStatusLabel,
  formatRefundMethodLabel,
  formatRefundStatusLabel,
} from "../utils/orderStatus";
import { formatAdminOrderDate } from "../utils/shippingLabel";
import { subscribeSupportStream } from "../utils/supportStream";
import { fetchProducts } from "../api/products";
import { API_URL as API_BASE_URL } from "../config/env";
import fallbackProductImage from "../assets/bg-home.jpeg";
import "../styles/products.css";

const DEFAULT_PRODUCT_CATEGORIES = [
  "Electronics",
  "Fashion",
  "Home & Living",
  "Audio",
  "Accessories",
  "Beauty & Personal Care",
  "Sports & Fitness",
  "Books & Stationery",
  "Grocery & Essentials",
  "Other",
];

const ALLOWED_STATUS_TRANSITIONS = {
  pending: ["processing", "cancelled"],
  processing: ["shipped", "pending", "cancelled", "failed"],
  shipped: ["delivered", "processing", "failed"],
  delivered: ["shipped", "processing", "failed", "return_requested"],
  return_requested: ["return_approved", "returned", "refunded", "return_rejected", "delivered"],
  return_approved: ["returned", "refunded", "return_rejected", "delivered"],
  returned: ["refunded", "return_approved", "return_requested", "delivered"],
  refunded: ["returned"],
  return_rejected: ["delivered"],
  cancelled: [],
  failed: ["pending", "processing", "shipped"],
};

const ORDER_STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "return_requested", label: "Return Requested" },
  { value: "return_approved", label: "Return Approved (Schedule Pickup)" },
  { value: "returned", label: "Returned (Received & Restock)" },
  { value: "refunded", label: "Refunded (Payout Completed)" },
  { value: "return_rejected", label: "Return Declined" },
  { value: "failed", label: "Failed / Undelivered" },
  { value: "cancelled", label: "Cancelled" },
];

const getStatusColor = (status) => {
  switch (status) {
    case "pending":
    case "return_requested":
      return "warning";
    case "processing":
    case "return_approved":
    case "returned":
      return "info";
    case "shipped":
      return "primary";
    case "delivered":
    case "refunded":
      return "success";
    case "cancelled":
    case "failed":
    case "return_rejected":
      return "error";
    default:
      return "default";
  }
};

const getPaymentMethodLabel = (paymentMethod) => {
  if (!paymentMethod) return "N/A";
  const method = paymentMethod.toLowerCase();
  if (["cash", "cash on delivery", "cod"].includes(method)) return "Cash on Delivery";
  if (["card", "credit", "debit"].includes(method)) return "Credit/Debit Card";
  if (method === "upi") return "UPI";
  return paymentMethod.charAt(0).toUpperCase() + paymentMethod.slice(1);
};

const AdminPage = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState(DEFAULT_PRODUCT_CATEGORIES);
  const [orders, setOrders] = useState([]);
  const [supportTickets, setSupportTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [sendingReplyId, setSendingReplyId] = useState(null);
  const [tabValue, setTabValue] = useState(0);
  const [openDialog, setOpenDialog] = useState(false);
  const [openOrderDialog, setOpenOrderDialog] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [labelOrder, setLabelOrder] = useState(null);
  const [refundReferenceDraft, setRefundReferenceDraft] = useState("");
  const [updatingRefund, setUpdatingRefund] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    category: "",
    price: "",
    description: "",
    quantity: "",
    image: null,
  });
  const [imagePreview, setImagePreview] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!auth) {
      navigate("/admin-login", { replace: true });
      return undefined;
    }
    let stopSupportStream = null;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (stopSupportStream) {
        stopSupportStream();
        stopSupportStream = null;
      }
      if (!user) {
        localStorage.removeItem("authToken");
        localStorage.removeItem("userRole");
        localStorage.removeItem("isAuthenticated");
        navigate("/admin-login", { replace: true });
        return;
      }

      try {
        const tokenResult = await getIdTokenResult(user, true);
        if (tokenResult.claims.role !== "admin") {
          await signOut(auth);
          navigate("/admin-login", { replace: true });
          return;
        }

        await Promise.all([loadProducts(), loadOrders(), loadSupportTickets()]);
        stopSupportStream = subscribeSupportStream({
          apiUrl: API_BASE_URL,
          getToken: () => user.getIdToken(),
          onTickets: (liveTickets) => setSupportTickets(liveTickets),
        });
      } catch (error) {
        console.error("Admin session verification failed:", error);
        await signOut(auth);
        navigate("/admin-login", { replace: true });
      }
    });

    return () => {
      unsubscribe();
      if (stopSupportStream) stopSupportStream();
    };
  }, [navigate]);

  const loadProducts = async () => {
    try {
      setLoading(true);
      const data = await fetchProducts();
      setProducts(data);
      const existingCategories = data
        .map((item) => (typeof item.category === "string" ? item.category.trim() : ""))
        .filter(Boolean);
      setCategories(Array.from(new Set([...DEFAULT_PRODUCT_CATEGORIES, ...existingCategories])));
    } catch (error) {
      console.error("Error loading products:", error);
      toast.error("Failed to load products.");
    } finally {
      setLoading(false);
    }
  };

  const loadOrders = async () => {
    try {
      setOrdersLoading(true);
      const user = auth?.currentUser;
      if (!user) return;

      const token = await user.getIdToken();
      const response = await axios.get(`${API_BASE_URL}/orders/admin/all`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      setOrders(response.data.orders || []);
      setSelectedOrder((prev) => {
        if (!prev) return null;
        return (response.data.orders || []).find((o) => o.id === prev.id) || prev;
      });
    } catch (error) {
      console.error("Error loading orders:", error);
      toast.error("Failed to load orders.");
    } finally {
      setOrdersLoading(false);
    }
  };

  const loadSupportTickets = async () => {
    try {
      setTicketsLoading(true);
      const user = auth?.currentUser;
      if (!user) return;
      const token = await user.getIdToken();
      const response = await axios.get(`${API_BASE_URL}/support/admin/all`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setSupportTickets(Array.isArray(response.data?.tickets) ? response.data.tickets : []);
    } catch {
      setSupportTickets([]);
    } finally {
      setTicketsLoading(false);
    }
  };

  const handleTicketStatusChange = async (ticketId, status) => {
    try {
      const token = await auth?.currentUser?.getIdToken();
      await axios.put(
        `${API_BASE_URL}/support/${ticketId}/status`,
        { status },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success("Support status updated.");
      loadSupportTickets();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to update ticket status.");
    }
  };

  const handleSendTicketReply = async (ticketId) => {
    const text = (replyDrafts[ticketId] || "").trim();
    if (!text) return;
    setSendingReplyId(ticketId);
    try {
      const token = await auth?.currentUser?.getIdToken();
      await axios.post(
        `${API_BASE_URL}/support/${ticketId}/reply`,
        { text },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setReplyDrafts((prev) => ({ ...prev, [ticketId]: "" }));
      toast.success("Reply sent to customer.");
      loadSupportTickets();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to send reply.");
      if (error.response?.status === 409) {
        loadSupportTickets();
      }
    } finally {
      setSendingReplyId(null);
    }
  };

  const handleStatusChange = async (orderId, newStatus) => {
    try {
      const user = auth?.currentUser;
      if (!user) {
        toast.error("Please login again.");
        navigate("/admin-login");
        return;
      }

      const token = await user.getIdToken();
      await axios.put(
        `${API_BASE_URL}/orders/${orderId}/status`,
        { status: newStatus },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      toast.success("Order status updated successfully!");
      loadOrders();
    } catch (error) {
      console.error("Error updating order status:", error);
      toast.error(error.response?.data?.message || "Failed to update order status.");
    }
  };

  const handleUpdateRefundStatus = async (orderId, refundStatus) => {
    setUpdatingRefund(true);
    try {
      const user = auth?.currentUser;
      if (!user) return;
      const token = await user.getIdToken();
      await axios.put(
        `${API_BASE_URL}/orders/${orderId}/refund`,
        {
          refundStatus,
          refundReference: refundReferenceDraft.trim(),
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(`Refund marked as ${formatRefundStatusLabel(refundStatus)}.`);
      setRefundReferenceDraft("");
      await loadOrders();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to update refund status.");
    } finally {
      setUpdatingRefund(false);
    }
  };

  const handleOpenDialog = (product = null) => {
    if (product) {
      setEditingProduct(product);
      setFormData({
        name: product.name || "",
        category: product.category || "",
        price: product.price ?? "",
        description: product.description || "",
        quantity: product.quantity ?? "",
        image: null,
      });
      setImagePreview(product.imageUrl || null);
    } else {
      setEditingProduct(null);
      setFormData({
        name: "",
        category: "",
        price: "",
        description: "",
        quantity: "",
        image: null,
      });
      setImagePreview(null);
    }
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setEditingProduct(null);
    setFormData({
      name: "",
      category: "",
      price: "",
      description: "",
      quantity: "",
      image: null,
    });
    setImagePreview(null);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (name === "price" && value !== "") {
      const parsed = Number(value);
      if (Number.isNaN(parsed) || parsed < 0) return;
    }
    if (name === "quantity" && value !== "") {
      const parsed = Number(value);
      if (Number.isNaN(parsed) || parsed < 0) return;
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const preventNegativeNumericKeys = (allowDecimal) => (e) => {
    const blocked = allowDecimal ? ["-", "+", "e", "E"] : ["-", "+", ".", "e", "E"];
    if (blocked.includes(e.key)) {
      e.preventDefault();
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setFormData((prev) => ({ ...prev, image: file }));
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async () => {
    const parsedPrice = Number(formData.price);
    const parsedQuantity = Number(formData.quantity);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      toast.error("Price must be greater than 0.");
      return;
    }
    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 0) {
      toast.error("Quantity must be 0 or a positive whole number.");
      return;
    }
    try {
      const user = auth?.currentUser;
      if (!user) {
        toast.error("Please login again.");
        navigate("/admin-login");
        return;
      }
      const token = await user.getIdToken();

      const formDataToSend = new FormData();
      formDataToSend.append("name", formData.name);
      formDataToSend.append("category", formData.category);
      formDataToSend.append("price", formData.price);
      formDataToSend.append("description", formData.description);
      formDataToSend.append("quantity", formData.quantity);
      if (formData.image) {
        formDataToSend.append("image", formData.image);
      }

      const config = {
        headers: {
          "Content-Type": "multipart/form-data",
          Authorization: `Bearer ${token}`,
        },
      };

      if (editingProduct) {
        await axios.put(`${API_BASE_URL}/products/update/${editingProduct.id}`, formDataToSend, config);
        toast.success("Product updated successfully!");
      } else {
        await axios.post(`${API_BASE_URL}/products/add`, formDataToSend, config);
        toast.success("Product added successfully!");
      }

      handleCloseDialog();
      loadProducts();
    } catch (error) {
      console.error("Error saving product:", error);
      toast.error(error.response?.data?.error || "Failed to save product.");
    }
  };

  const handleDelete = async (productId) => {
    if (!window.confirm("Are you sure you want to delete this product?")) {
      return;
    }

    try {
      const user = auth?.currentUser;
      if (!user) {
        toast.error("Please login again.");
        navigate("/admin-login");
        return;
      }
      const token = await user.getIdToken();

      await axios.delete(`${API_BASE_URL}/products/delete/${productId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      toast.success("Product deleted successfully!");
      loadProducts();
    } catch (error) {
      console.error("Error deleting product:", error);
      toast.error("Failed to delete product.");
    }
  };

  const handleLogout = async () => {
    try {
      if (auth) await signOut(auth);
      localStorage.removeItem("authToken");
      localStorage.removeItem("userRole");
      localStorage.removeItem("isAuthenticated");
      toast.success("Logged out successfully!");
      navigate("/admin-login", { replace: true });
    } catch (error) {
      console.error("Admin sign-out failed:", error);
      toast.error("Unable to sign out. Please try again.");
    }
  };

  if (loading) {
    return (
      <div className="admin-shell" style={{ display: "grid", placeItems: "center", minHeight: "100vh" }}>
        <CircularProgress sx={{ color: "#ff633e" }} />
      </div>
    );
  }

  return (
    <div className="admin-shell">
      <header className="admin-bar">
        <div className="admin-bar__inner">
          <div className="admin-bar__title">
            <Link to="/">
              <BrandLogo light />
            </Link>
            <span className="admin-bar__badge">Admin Dashboard</span>
          </div>
          <div className="admin-bar__actions">
            <Link
              to="/products"
              className="sx-pill-btn sx-pill-btn--ghost"
              style={{ color: "#fff", borderColor: "rgba(255,255,255,0.22)", padding: "8px 16px" }}
            >
              Storefront
            </Link>
            <button
              type="button"
              className="sx-pill-btn sx-pill-btn--accent"
              style={{ padding: "8px 16px" }}
              onClick={handleLogout}
            >
              <FiLogOut aria-hidden="true" /> Logout
            </button>
          </div>
        </div>
      </header>

      <Container maxWidth="lg" sx={{ py: 4 }}>
        <div className="sx-tabs" role="tablist" aria-label="Admin sections">
          <button
            type="button"
            role="tab"
            aria-selected={tabValue === 0}
            className={`sx-tab ${tabValue === 0 ? "is-active" : ""}`}
            onClick={() => setTabValue(0)}
          >
            <FiPackage style={{ marginRight: 6, verticalAlign: "-2px" }} aria-hidden="true" />
            Products ({products.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tabValue === 1}
            className={`sx-tab ${tabValue === 1 ? "is-active" : ""}`}
            onClick={() => setTabValue(1)}
          >
            <FiShoppingBag style={{ marginRight: 6, verticalAlign: "-2px" }} aria-hidden="true" />
            Orders ({orders.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tabValue === 2}
            className={`sx-tab ${tabValue === 2 ? "is-active" : ""}`}
            onClick={() => setTabValue(2)}
          >
            <FiHeadphones style={{ marginRight: 6, verticalAlign: "-2px" }} aria-hidden="true" />
            Customer Service ({supportTickets.length})
          </button>
        </div>

        {/* Products Tab */}
        {tabValue === 0 && (
          <>
            <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={2} mb={3}>
              <Typography variant="h4" sx={{ fontFamily: "'Manrope', sans-serif", fontWeight: 800 }}>
                Product Management
              </Typography>
              <button
                type="button"
                className="sx-pill-btn sx-pill-btn--accent"
                onClick={() => handleOpenDialog()}
              >
                <FiPlus aria-hidden="true" /> Add Product
              </button>
            </Box>

            {products.length === 0 ? (
              <Alert severity="info" sx={{ borderRadius: "14px" }}>
                No products found. Add your first product!
              </Alert>
            ) : (
              <div className="shop-grid">
                {products.map((product) => (
                  <article className="product-card" key={product.id}>
                    <div className="product-card__media">
                      <img
                        src={product.imageUrl || fallbackProductImage}
                        alt={product.name}
                        className="product-card__img"
                      />
                    </div>
                    <div className="product-card__body">
                      {product.category && (
                        <div className="product-card__meta">
                          <span className="product-card__category">{product.category}</span>
                        </div>
                      )}
                      <h2 className="product-card__title">{product.name}</h2>
                      <p className="product-card__desc">{product.description}</p>
                      <div className="product-card__footer">
                        <div className="product-card__price-row">
                          <span className="product-card__price">₹{product.price}</span>
                          <span className="product-card__stock product-card__stock--in">
                            Stock: {product.quantity}
                          </span>
                        </div>
                        <div style={{ display: "flex", gap: 8 }}>
                          <button
                            type="button"
                            className="sx-pill-btn sx-pill-btn--ghost"
                            style={{ flex: 1, padding: "8px 12px", fontSize: 12 }}
                            onClick={() => handleOpenDialog(product)}
                          >
                            <FiEdit2 size={13} aria-hidden="true" /> Edit
                          </button>
                          <button
                            type="button"
                            className="sx-pill-btn sx-pill-btn--danger"
                            style={{ flex: 1, padding: "8px 12px", fontSize: 12 }}
                            onClick={() => handleDelete(product.id)}
                          >
                            <FiTrash2 size={13} aria-hidden="true" /> Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* Add/Edit Product Dialog */}
            <Dialog
              open={openDialog}
              onClose={handleCloseDialog}
              maxWidth="md"
              fullWidth
              PaperProps={{ className: "sx-dialog-paper" }}
            >
              <DialogTitle sx={{ fontFamily: "'Manrope', sans-serif", fontWeight: 800 }}>
                {editingProduct ? "Edit Product" : "Add New Product"}
              </DialogTitle>
              <DialogContent>
                <Box component="form" sx={{ mt: 1 }}>
                  <TextField
                    fullWidth
                    label="Product Name"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    margin="normal"
                    required
                  />
                  <FormControl fullWidth margin="normal" required>
                    <InputLabel id="admin-product-category-label" htmlFor="admin-product-category-input">
                      Category
                    </InputLabel>
                    <Select
                      labelId="admin-product-category-label"
                      id="admin-product-category"
                      name="category"
                      label="Category"
                      value={formData.category}
                      onChange={handleInputChange}
                      inputProps={{ id: "admin-product-category-input" }}
                    >
                      {categories.map((cat) => (
                        <MenuItem key={cat} value={cat}>
                          {cat}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                  <TextField
                    fullWidth
                    label="Price"
                    name="price"
                    type="number"
                    value={formData.price}
                    onChange={handleInputChange}
                    onKeyDown={preventNegativeNumericKeys(true)}
                    inputProps={{ min: 0.01, step: "any" }}
                    error={formData.price !== "" && Number(formData.price) <= 0}
                    helperText={
                      formData.price !== "" && Number(formData.price) <= 0
                        ? "Price must be greater than 0"
                        : ""
                    }
                    margin="normal"
                    required
                  />
                  <TextField
                    fullWidth
                    label="Description"
                    name="description"
                    multiline
                    rows={3}
                    value={formData.description}
                    onChange={handleInputChange}
                    margin="normal"
                    required
                  />
                  <TextField
                    fullWidth
                    label="Quantity"
                    name="quantity"
                    type="number"
                    value={formData.quantity}
                    onChange={handleInputChange}
                    onKeyDown={preventNegativeNumericKeys(false)}
                    inputProps={{ min: 0, step: 1 }}
                    error={
                      formData.quantity !== "" &&
                      (!Number.isInteger(Number(formData.quantity)) || Number(formData.quantity) < 0)
                    }
                    helperText={
                      formData.quantity !== "" &&
                      (!Number.isInteger(Number(formData.quantity)) || Number(formData.quantity) < 0)
                        ? "Quantity must be 0 or a positive whole number"
                        : ""
                    }
                    margin="normal"
                    required
                  />
                  <Box marginTop={2}>
                    <input
                      accept="image/png,image/jpeg"
                      style={{ display: "none" }}
                      id="image-upload"
                      type="file"
                      onChange={handleImageChange}
                    />
                    <label htmlFor="image-upload">
                      <Button
                        variant="outlined"
                        component="span"
                        fullWidth
                        sx={{ borderRadius: "99px", textTransform: "none", fontWeight: 700, color: "#211d1b" }}
                      >
                        {editingProduct && !formData.image ? "Change Image" : "Upload Image"}
                      </Button>
                    </label>
                    {imagePreview && (
                      <Box marginTop={2}>
                        <img
                          src={imagePreview}
                          alt="Preview"
                          style={{
                            maxWidth: "100%",
                            maxHeight: 200,
                            objectFit: "contain",
                          }}
                        />
                      </Box>
                    )}
                  </Box>
                </Box>
              </DialogContent>
              <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
                <button type="button" className="sx-pill-btn sx-pill-btn--ghost" onClick={handleCloseDialog}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="sx-pill-btn sx-pill-btn--accent"
                  onClick={handleSubmit}
                  disabled={
                    !formData.name.trim() ||
                    !formData.category ||
                    formData.price === "" ||
                    Number(formData.price) <= 0 ||
                    !formData.description.trim() ||
                    formData.quantity === "" ||
                    Number(formData.quantity) < 0 ||
                    !Number.isInteger(Number(formData.quantity)) ||
                    (!formData.image && !editingProduct)
                  }
                >
                  {editingProduct ? "Update" : "Add"}
                </button>
              </DialogActions>
            </Dialog>
          </>
        )}

        {/* Orders Tab */}
        {tabValue === 1 && (
          <>
            <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={2} mb={3}>
              <Typography variant="h4" sx={{ fontFamily: "'Manrope', sans-serif", fontWeight: 800 }}>
                Order Management
              </Typography>
              <button
                type="button"
                className="sx-pill-btn sx-pill-btn--ghost"
                onClick={loadOrders}
                disabled={ordersLoading}
              >
                <FiRefreshCw aria-hidden="true" /> Refresh
              </button>
            </Box>

            {ordersLoading ? (
              <Box display="flex" justifyContent="center" py={4}>
                <CircularProgress sx={{ color: "#ff633e" }} />
              </Box>
            ) : orders.length === 0 ? (
              <Alert severity="info" sx={{ borderRadius: "14px" }}>
                No orders found.
              </Alert>
            ) : (
              <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: "18px", bgcolor: "#fffdfa" }}>
                <Table>
                  <TableHead>
                    <TableRow sx={{ bgcolor: "#f7f2ea" }}>
                      <TableCell sx={{ fontWeight: 800 }}>Order ID</TableCell>
                      <TableCell sx={{ fontWeight: 800 }}>Customer</TableCell>
                      <TableCell sx={{ fontWeight: 800 }}>Date</TableCell>
                      <TableCell sx={{ fontWeight: 800 }}>Items</TableCell>
                      <TableCell sx={{ fontWeight: 800 }}>Total</TableCell>
                      <TableCell sx={{ fontWeight: 800 }}>Payment Method</TableCell>
                      <TableCell sx={{ fontWeight: 800 }}>Status</TableCell>
                      <TableCell sx={{ fontWeight: 800 }}>Update Status</TableCell>
                      <TableCell sx={{ fontWeight: 800 }}>Label</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {orders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell>
                          <Button
                            size="small"
                            onClick={(e) => {
                              e.currentTarget.blur();
                              setSelectedOrder(order);
                              setOpenOrderDialog(true);
                            }}
                            sx={{ textTransform: "none", fontWeight: 800, color: "#e84b2b" }}
                          >
                            #{order.orderId || order.id.slice(0, 8)}
                          </Button>
                        </TableCell>
                        <TableCell>{order.shippingAddress?.fullName || "N/A"}</TableCell>
                        <TableCell>{formatAdminOrderDate(order.createdAt)}</TableCell>
                        <TableCell>{order.items?.length || 0} items</TableCell>
                        <TableCell>₹{Number(order.total || 0).toFixed(2)}</TableCell>
                        <TableCell>
                          <Chip label={getPaymentMethodLabel(order.paymentMethod)} size="small" variant="outlined" />
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={formatOrderStatusLabel(order.status).toUpperCase()}
                            color={getStatusColor(order.status)}
                            size="small"
                          />
                        </TableCell>
                        <TableCell>
                          {(() => {
                            const currentStatus = order.status || "pending";
                            const allowedNext = ALLOWED_STATUS_TRANSITIONS[currentStatus] || [];
                            return (
                              <FormControl size="small" style={{ minWidth: 185 }}>
                                <Select
                                  value={currentStatus}
                                  SelectDisplayProps={{
                                    "aria-label": `Order status for ${order.orderId || order.id}`,
                                  }}
                                  onChange={(e) => {
                                    const nextStatus = e.target.value;
                                    if (nextStatus === currentStatus) return;
                                    handleStatusChange(order.id, nextStatus);
                                  }}
                                  disabled={allowedNext.length === 0}
                                >
                                  {ORDER_STATUS_OPTIONS.filter((opt) => {
                                    if (opt.value === currentStatus || allowedNext.includes(opt.value)) return true;
                                    return ["pending", "processing", "shipped", "delivered"].includes(opt.value);
                                  }).map((opt) => (
                                    <MenuItem
                                      key={opt.value}
                                      value={opt.value}
                                      disabled={opt.value !== currentStatus && !allowedNext.includes(opt.value)}
                                    >
                                      {opt.label}
                                    </MenuItem>
                                  ))}
                                </Select>
                              </FormControl>
                            );
                          })()}
                        </TableCell>
                        <TableCell>
                          <button
                            type="button"
                            className="sx-pill-btn sx-pill-btn--ghost"
                            style={{ padding: "6px 12px", fontSize: 12, whiteSpace: "nowrap" }}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              setLabelOrder(order);
                            }}
                          >
                            <FiPrinter size={13} aria-hidden="true" /> Print Label
                          </button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </>
        )}

        {/* Customer Service Tab */}
        {tabValue === 2 && (
          <>
            <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={2} mb={3}>
              <Typography variant="h4" sx={{ fontFamily: "'Manrope', sans-serif", fontWeight: 800 }}>
                Customer Service Inbox
              </Typography>
              <button
                type="button"
                className="sx-pill-btn sx-pill-btn--ghost"
                onClick={loadSupportTickets}
                disabled={ticketsLoading}
              >
                <FiRefreshCw aria-hidden="true" /> Refresh
              </button>
            </Box>

            {ticketsLoading ? (
              <Box display="flex" justifyContent="center" py={4}>
                <CircularProgress sx={{ color: "#ff633e" }} />
              </Box>
            ) : supportTickets.length === 0 ? (
              <Alert severity="info" sx={{ borderRadius: "14px" }}>
                No customer service inquiries yet.
              </Alert>
            ) : (
              <SupportTicketTree
                tickets={supportTickets}
                mode="admin"
                replyDrafts={replyDrafts}
                onReplyDraftChange={(ticketId, val) =>
                  setReplyDrafts((prev) => ({ ...prev, [ticketId]: val }))
                }
                sendingReplyId={sendingReplyId}
                onSendReply={handleSendTicketReply}
                orders={orders}
                orderStatusOptions={ORDER_STATUS_OPTIONS}
                allowedOrderTransitions={ALLOWED_STATUS_TRANSITIONS}
                onOrderStatusChange={handleStatusChange}
                onTicketStatusChange={handleTicketStatusChange}
              />
            )}
          </>
        )}

        {/* Order Details Dialog */}
        <Dialog
          open={openOrderDialog}
          onClose={() => {
            setOpenOrderDialog(false);
            setSelectedOrder(null);
          }}
          maxWidth="md"
          fullWidth
          PaperProps={{ className: "sx-dialog-paper" }}
        >
          <DialogTitle sx={{ fontFamily: "'Manrope', sans-serif", fontWeight: 800 }}>
            Order Details
          </DialogTitle>
          <DialogContent>
            {selectedOrder && (
              <Box>
                <Grid container spacing={2} mt={1}>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Order ID
                    </Typography>
                    <Typography variant="body1" gutterBottom>
                      #{selectedOrder.orderId || selectedOrder.id.slice(0, 8)}
                    </Typography>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Order Date
                    </Typography>
                    <Typography variant="body1" gutterBottom>
                      {formatAdminOrderDate(selectedOrder.createdAt, true)}
                    </Typography>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Customer Name
                    </Typography>
                    <Typography variant="body1" gutterBottom>
                      {selectedOrder.shippingAddress?.fullName || "N/A"}
                    </Typography>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Phone
                    </Typography>
                    <Typography variant="body1" gutterBottom>
                      {selectedOrder.shippingAddress?.phone || "N/A"}
                    </Typography>
                  </Grid>
                  <Grid item xs={12}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Shipping Address
                    </Typography>
                    <Typography variant="body1" gutterBottom>
                      {selectedOrder.shippingAddress
                        ? `${selectedOrder.shippingAddress.address}, ${selectedOrder.shippingAddress.city}, ${selectedOrder.shippingAddress.state} - ${selectedOrder.shippingAddress.zipCode}${selectedOrder.shippingAddress.country ? `, ${selectedOrder.shippingAddress.country}` : ""}`
                        : "N/A"}
                    </Typography>
                  </Grid>
                  <Grid item xs={12}>
                    <Divider sx={{ my: 2 }} />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Payment Method
                    </Typography>
                    <Box mt={1}>
                      <Chip
                        label={getPaymentMethodLabel(selectedOrder.paymentMethod)}
                        size="medium"
                        variant="outlined"
                      />
                    </Box>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Payment ID
                    </Typography>
                    <Typography variant="body1" gutterBottom>
                      {selectedOrder.paymentId || "N/A"}
                    </Typography>
                  </Grid>
                  <Grid item xs={12}>
                    <Typography variant="subtitle2" color="textSecondary" gutterBottom>
                      Order Items
                    </Typography>
                    <TableContainer component={Paper} variant="outlined">
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Product</TableCell>
                            <TableCell>Quantity</TableCell>
                            <TableCell>Price</TableCell>
                            <TableCell>Subtotal</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {selectedOrder.items?.map((item, index) => (
                            <TableRow key={index}>
                              <TableCell>{item.name}</TableCell>
                              <TableCell>{item.quantity}</TableCell>
                              <TableCell>₹{item.price?.toFixed(2)}</TableCell>
                              <TableCell>₹{item.subtotal?.toFixed(2)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Grid>
                  <Grid item xs={12}>
                    <Divider sx={{ my: 2 }} />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Subtotal
                    </Typography>
                    <Typography variant="body1">₹{selectedOrder.subtotal?.toFixed(2)}</Typography>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Tax (10%)
                    </Typography>
                    <Typography variant="body1">₹{selectedOrder.tax?.toFixed(2)}</Typography>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Shipping
                    </Typography>
                    <Typography variant="body1">₹{selectedOrder.shipping?.toFixed(2)}</Typography>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="h6" sx={{ color: "#211d1b", fontWeight: 800 }}>
                      Total: ₹{selectedOrder.total?.toFixed(2)}
                    </Typography>
                  </Grid>
                  <Grid item xs={12}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Status
                    </Typography>
                    <Box mt={1}>
                      <Chip
                        label={formatOrderStatusLabel(selectedOrder.status).toUpperCase()}
                        color={getStatusColor(selectedOrder.status)}
                        size="medium"
                      />
                    </Box>
                  </Grid>
                  {selectedOrder.returnRequest && (
                    <Grid item xs={12}>
                      <Alert severity="warning" sx={{ borderRadius: "12px" }}>
                        <Box>
                          <strong>
                            Return Request
                            {selectedOrder.returnRequest.returnCode
                              ? ` (${selectedOrder.returnRequest.returnCode})`
                              : ""}
                            :
                          </strong>{" "}
                          {selectedOrder.returnRequest.reason} (
                          {selectedOrder.returnRequest.preferredResolution || "refund"})
                          {selectedOrder.returnRequest.comments
                            ? ` — ${selectedOrder.returnRequest.comments}`
                            : ""}
                        </Box>
                        {selectedOrder.returnRequest.preferredResolution !== "replacement" && (
                          <Box mt={1} sx={{ fontSize: 13 }}>
                            <strong>Refund:</strong> ₹
                            {Number(
                              selectedOrder.returnRequest.refundAmount ?? selectedOrder.total ?? 0
                            ).toFixed(2)}{" "}
                            via{" "}
                            {formatRefundMethodLabel(selectedOrder.returnRequest.refundMethod)}
                            {selectedOrder.returnRequest.refundDestination
                              ? ` (${selectedOrder.returnRequest.refundDestination})`
                              : ""}{" "}
                            · <strong>Status:</strong>{" "}
                            {formatRefundStatusLabel(selectedOrder.returnRequest.refundStatus)}
                            {selectedOrder.returnRequest.refundReference
                              ? ` · Ref: ${selectedOrder.returnRequest.refundReference}`
                              : ""}
                          </Box>
                        )}
                        {selectedOrder.returnRequest.preferredResolution !== "replacement" &&
                          ["return_requested", "return_approved", "returned", "refunded"].includes(
                            selectedOrder.status
                          ) && (
                            <Box display="flex" flexWrap="wrap" gap={1} mt={1.5} alignItems="center">
                              <TextField
                                size="small"
                                placeholder="Refund UTR / Reference ID (optional)"
                                value={refundReferenceDraft}
                                onChange={(e) => setRefundReferenceDraft(e.target.value)}
                                sx={{ minWidth: 220, bgcolor: "#fff" }}
                              />
                              <button
                                type="button"
                                className="sx-pill-btn sx-pill-btn--ghost"
                                style={{ padding: "6px 14px", fontSize: 12 }}
                                disabled={updatingRefund}
                                onClick={() =>
                                  handleUpdateRefundStatus(selectedOrder.id, "initiated")
                                }
                              >
                                Mark Refund Initiated
                              </button>
                              <button
                                type="button"
                                className="sx-pill-btn sx-pill-btn--accent"
                                style={{ padding: "6px 14px", fontSize: 12 }}
                                disabled={updatingRefund}
                                onClick={() =>
                                  handleUpdateRefundStatus(selectedOrder.id, "completed")
                                }
                              >
                                Mark Refund Completed
                              </button>
                            </Box>
                          )}
                      </Alert>
                    </Grid>
                  )}
                </Grid>
              </Box>
            )}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
            <button
              type="button"
              className="sx-pill-btn sx-pill-btn--ghost"
              onClick={() => {
                setOpenOrderDialog(false);
                setSelectedOrder(null);
              }}
            >
              Close
            </button>
            {selectedOrder && (
              <button
                type="button"
                className="sx-pill-btn sx-pill-btn--accent"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setLabelOrder(selectedOrder);
                }}
              >
                <FiPrinter size={14} aria-hidden="true" /> Print Shipping Sticker
              </button>
            )}
          </DialogActions>
        </Dialog>

        <ShippingLabelDialog
          open={Boolean(labelOrder)}
          order={labelOrder}
          onClose={() => setLabelOrder(null)}
        />
      </Container>
    </div>
  );
};

export default AdminPage;
