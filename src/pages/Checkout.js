import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Container,
  Divider,
  Grid,
  TextField,
  Typography,
} from "@mui/material";
import { toast } from "react-toastify";
import axios from "axios";
import { auth } from "../firebase";
import useStore from "../store/useStore";

const API_URL = (process.env.REACT_APP_API_URL || "https://shopxpress-backend.onrender.com/api").replace(/\/$/, "");
const SHIPPING_FEE = 50;
const TAX_RATE = 0.1;

const EMPTY_ADDRESS = {
  fullName: "",
  address: "",
  city: "",
  state: "",
  zipCode: "",
  phone: "",
};

export default function Checkout() {
  const navigate = useNavigate();
  const cart = useStore((state) => state.cart);
  const [shippingAddress, setShippingAddress] = useState(EMPTY_ADDRESS);
  const [loading, setLoading] = useState(false);

  const estimate = useMemo(() => {
    const subtotal = cart.reduce(
      (sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0),
      0
    );
    const tax = Math.round((subtotal * TAX_RATE + Number.EPSILON) * 100) / 100;
    return { subtotal, tax, shipping: SHIPPING_FEE, total: subtotal + tax + SHIPPING_FEE };
  }, [cart]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setShippingAddress((current) => ({ ...current, [name]: value }));
  };

  const handlePlaceOrder = async (event) => {
    event.preventDefault();
    if (loading) return;

    const missingField = Object.values(shippingAddress).some((value) => !value.trim());
    if (missingField) {
      toast.error("Please complete all shipping address fields.");
      return;
    }

    const user = auth.currentUser;
    if (!user) {
      toast.info("Please sign in to place your order.");
      navigate("/login", { state: { from: "/checkout" } });
      return;
    }

    setLoading(true);
    try {
      const token = await user.getIdToken();
      const response = await axios.post(
        `${API_URL}/orders`,
        { shippingAddress, paymentMethod: "cod" },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const order = response.data?.order;
      if (!order?.id || !Number.isFinite(Number(order.total))) {
        throw new Error("The server did not return a valid order confirmation.");
      }

      useStore.getState().resetCart();
      toast.success(`Order placed! Pay ₹${Number(order.total).toFixed(2)} on delivery.`);
      navigate("/user-dashboard", { state: { orderId: order.id } });
    } catch (error) {
      console.error("Checkout request failed:", error.response?.status || error.message);
      toast.error(error.response?.data?.message || error.message || "Unable to place your order. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!cart.length) {
    return (
      <Container maxWidth="md" className="checkout-page">
        <Box sx={{ py: 8, textAlign: "center" }}>
          <Typography variant="h4" gutterBottom>Your cart is empty</Typography>
          <Button variant="contained" onClick={() => navigate("/products")}>Continue shopping</Button>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" className="checkout-page">
      <Typography variant="h3" gutterBottom>Checkout</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        A few details, then your order is on its way.
      </Typography>

      <Grid container spacing={3}>
        <Grid item xs={12} md={8}>
          <Card>
            <CardContent sx={{ p: { xs: 2, md: 3 } }}>
              <Typography variant="h5" gutterBottom>Delivery address</Typography>
              <Box component="form" onSubmit={handlePlaceOrder} noValidate>
                <Grid container spacing={2} sx={{ mt: 0.5 }}>
                  {[
                    ["fullName", "Full name"],
                    ["phone", "Phone number"],
                    ["address", "Street address"],
                    ["city", "City"],
                    ["state", "State"],
                    ["zipCode", "PIN code"],
                  ].map(([name, label]) => (
                    <Grid item xs={12} sm={name === "address" ? 12 : 6} key={name}>
                      <TextField
                        fullWidth
                        required
                        name={name}
                        label={label}
                        value={shippingAddress[name]}
                        onChange={handleChange}
                        inputProps={{ maxLength: name === "address" ? 500 : 120 }}
                        autoComplete={name === "fullName" ? "name" : name === "phone" ? "tel" : name === "address" ? "street-address" : "off"}
                      />
                    </Grid>
                  ))}
                </Grid>

                <Divider sx={{ my: 3 }} />
                <Typography variant="h5" gutterBottom>Payment method</Typography>
                <Alert severity="info" sx={{ mb: 2 }}>
                  Cash on Delivery is currently the only enabled payment method. Online payments will appear only after a verified payment provider is integrated.
                </Alert>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 3 }}>
                  <Typography fontWeight={700}>Cash on Delivery</Typography>
                  <Typography color="text.secondary" variant="body2">Pay when your order arrives</Typography>
                </Box>

                <Button
                  type="submit"
                  variant="contained"
                  size="large"
                  fullWidth
                  disabled={loading}
                  sx={{ py: 1.5 }}
                >
                  {loading ? <CircularProgress size={24} color="inherit" /> : "Place order"}
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={4}>
          <Card>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h5" gutterBottom>Order summary</Typography>
              {cart.map((item) => (
                <Box key={item.productId || item.id} sx={{ display: "flex", justifyContent: "space-between", gap: 2, py: 1 }}>
                  <Typography variant="body2">{item.name} × {item.quantity}</Typography>
                  <Typography variant="body2" fontWeight={600}>
                    ₹{((Number(item.price) || 0) * (Number(item.quantity) || 0)).toFixed(2)}
                  </Typography>
                </Box>
              ))}
              <Divider sx={{ my: 2 }} />
              <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
                <Typography color="text.secondary">Subtotal</Typography>
                <Typography>₹{estimate.subtotal.toFixed(2)}</Typography>
              </Box>
              <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
                <Typography color="text.secondary">Estimated tax</Typography>
                <Typography>₹{estimate.tax.toFixed(2)}</Typography>
              </Box>
              <Box sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}>
                <Typography color="text.secondary">Shipping</Typography>
                <Typography>₹{estimate.shipping.toFixed(2)}</Typography>
              </Box>
              <Divider sx={{ mb: 2 }} />
              <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                <Typography variant="h6">Estimated total</Typography>
                <Typography variant="h6" fontWeight={800}>₹{estimate.total.toFixed(2)}</Typography>
              </Box>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
                Final price is calculated and confirmed by the server when the order is placed.
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Container>
  );
}
