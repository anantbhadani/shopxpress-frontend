import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Card,
  CardContent,
  CircularProgress,
  Divider,
  FormControl,
  Grid,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Typography,
} from "@mui/material";
import { FiChevronRight, FiMapPin, FiShoppingBag } from "react-icons/fi";
import { toast } from "react-toastify";
import axios from "axios";
import { auth } from "../firebase";
import useStore from "../store/useStore";
import { API_URL } from "../config/env";

const SHIPPING_FEE = 50;
const TAX_RATE = 0.1;

const COUNTRIES = [
  "India",
  "United States",
  "United Kingdom",
  "Canada",
  "Australia",
  "Singapore",
  "United Arab Emirates",
  "Germany",
  "Other",
];

const INDIAN_STATES = [
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];

const STATE_ALIASES = {
  "nct of delhi": "Delhi",
  "new delhi": "Delhi",
  orissa: "Odisha",
  pondicherry: "Puducherry",
  uttaranchal: "Uttarakhand",
};

const matchIndianState = (rawState) => {
  if (typeof rawState !== "string" || !rawState.trim()) return "";
  const cleaned = rawState.trim();
  const alias = STATE_ALIASES[cleaned.toLowerCase()];
  if (alias) return alias;
  const exact = INDIAN_STATES.find((s) => s.toLowerCase() === cleaned.toLowerCase());
  return exact || cleaned;
};

const EMPTY_ADDRESS = {
  fullName: "",
  phone: "",
  zipCode: "",
  country: "India",
  state: "",
  city: "",
  address: "",
};

const lookupIndianPincode = async (pincode, signal) => {
  try {
    const res = await fetch(`https://api.postalpincode.in/pincode/${pincode}`, { signal });
    if (res.ok) {
      const data = await res.json();
      const first = Array.isArray(data) ? data[0] : null;
      const office = first?.Status === "Success" ? first.PostOffice?.[0] : null;
      if (office) {
        const locality = office.Name || office.Block || office.Taluk || "";
        const city = office.District || office.Division || "";
        const state = matchIndianState(office.State || "");
        const country = office.Country || "India";
        return { locality, city, state, country };
      }
    }
  } catch (err) {
    if (err.name === "AbortError") throw err;
  }

  const fallbackRes = await fetch(`https://api.zippopotam.us/in/${pincode}`, { signal });
  if (!fallbackRes.ok) return null;
  const fallbackData = await fallbackRes.json();
  const place = fallbackData?.places?.[0];
  if (!place) return null;
  return {
    locality: place["place name"] || "",
    city: place["place name"] || "",
    state: matchIndianState(place.state || ""),
    country: fallbackData.country || "India",
  };
};

export default function Checkout() {
  const navigate = useNavigate();
  const cart = useStore((state) => state.cart);
  const [shippingAddress, setShippingAddress] = useState(EMPTY_ADDRESS);
  const [loading, setLoading] = useState(false);
  const [pincodeLoading, setPincodeLoading] = useState(false);
  const [pincodeStatus, setPincodeStatus] = useState({ type: "", text: "" });
  const lastAutoAddressRef = useRef("");
  const lastLookedUpPinRef = useRef("");

  const estimate = useMemo(() => {
    const subtotal = cart.reduce(
      (sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0),
      0
    );
    const tax = Math.round((subtotal * TAX_RATE + Number.EPSILON) * 100) / 100;
    return { subtotal, tax, shipping: SHIPPING_FEE, total: subtotal + tax + SHIPPING_FEE };
  }, [cart]);

  useEffect(() => {
    const cleanPin = shippingAddress.zipCode.replace(/\s+/g, "");
    if (shippingAddress.country !== "India") {
      setPincodeLoading(false);
      setPincodeStatus({ type: "", text: "" });
      return undefined;
    }

    if (!/^\d{6}$/.test(cleanPin)) {
      setPincodeLoading(false);
      lastLookedUpPinRef.current = "";
      if (cleanPin.length === 0) {
        setPincodeStatus({ type: "", text: "" });
      }
      return undefined;
    }

    if (lastLookedUpPinRef.current === cleanPin) {
      return undefined;
    }

    const controller = new AbortController();
    const runLookup = async () => {
      setPincodeLoading(true);
      setPincodeStatus({ type: "", text: "" });
      try {
        const result = await lookupIndianPincode(cleanPin, controller.signal);
        if (controller.signal.aborted) return;

        if (!result) {
          setPincodeStatus({
            type: "warning",
            text: "PIN code not found. Please enter your city, state, and address manually.",
          });
          return;
        }

        lastLookedUpPinRef.current = cleanPin;
        const locationParts = [result.locality, result.city].filter(Boolean);
        const autoLocation = Array.from(new Set(locationParts)).join(", ");

        setShippingAddress((current) => {
          const currentTrimmed = current.address.trim();
          let nextAddress = current.address;
          if (!currentTrimmed || currentTrimmed === lastAutoAddressRef.current) {
            nextAddress = autoLocation;
          } else if (
            autoLocation &&
            !currentTrimmed.toLowerCase().includes((result.locality || result.city || "").toLowerCase())
          ) {
            nextAddress = `${currentTrimmed}, ${autoLocation}`;
          }
          lastAutoAddressRef.current = autoLocation;

          return {
            ...current,
            city: result.city || current.city,
            state: result.state || current.state,
            country: result.country || current.country || "India",
            address: nextAddress || current.address,
          };
        });

        const detectedLabel = [result.locality, result.city, result.state].filter(Boolean).join(", ");
        setPincodeStatus({
          type: "success",
          text: detectedLabel ? `Location detected: ${detectedLabel}` : "PIN code matched.",
        });
      } catch (err) {
        if (err.name === "AbortError") return;
        setPincodeStatus({
          type: "warning",
          text: "Could not look up PIN code right now. You can enter your address manually.",
        });
      } finally {
        if (!controller.signal.aborted) {
          setPincodeLoading(false);
        }
      }
    };

    runLookup();
    return () => controller.abort();
  }, [shippingAddress.zipCode, shippingAddress.country]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setShippingAddress((current) => {
      if (name === "country" && value !== current.country) {
        return { ...current, country: value, state: value === "India" ? "" : current.state };
      }
      return { ...current, [name]: value };
    });
  };

  const handlePlaceOrder = async (event) => {
    event.preventDefault();
    if (loading) return;

    const missingField = Object.values(shippingAddress).some((value) => !String(value || "").trim());
    if (missingField) {
      toast.error("Please complete all shipping address fields.");
      return;
    }

    const user = auth?.currentUser;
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
      navigate("/orders", { state: { orderId: order.id } });
    } catch (error) {
      console.error("Checkout request failed:", error.response?.status || error.message);
      toast.error(error.response?.data?.message || error.message || "Unable to place your order. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!cart.length) {
    return (
      <div className="page-shell">
        <div className="checkout-page">
          <div className="sx-card sx-card--pad" style={{ maxWidth: 520, margin: "48px auto", textAlign: "center", padding: "48px 24px" }}>
            <div
              style={{
                width: 58,
                height: 58,
                borderRadius: "50%",
                background: "#f5eee4",
                color: "#ff633e",
                display: "grid",
                placeItems: "center",
                margin: "0 auto 14px",
                fontSize: 24,
              }}
            >
              <FiShoppingBag />
            </div>
            <h1 style={{ fontFamily: "Manrope, sans-serif", fontSize: 24, fontWeight: 800, margin: "0 0 18px" }}>
              Your cart is empty
            </h1>
            <button
              type="button"
              className="sx-pill-btn sx-pill-btn--accent"
              onClick={() => navigate("/products")}
            >
              Continue shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  const stateOptions =
    shippingAddress.state && !INDIAN_STATES.includes(shippingAddress.state)
      ? [shippingAddress.state, ...INDIAN_STATES]
      : INDIAN_STATES;

  return (
    <div className="page-shell">
      <section className="page-hero">
        <div className="page-hero__orb" aria-hidden="true" />
        <div className="page-hero__grid" aria-hidden="true" />
        <div className="page-hero__inner">
          <nav className="page-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <FiChevronRight aria-hidden="true" />
            <Link to="/cart">Shopping Bag</Link>
            <FiChevronRight aria-hidden="true" />
            <span aria-current="page">Checkout</span>
          </nav>
          <span className="eyebrow eyebrow--dark">
            <span className="eyebrow-dot" /> CASH ON DELIVERY
          </span>
          <h1>
            <em>Checkout</em>
          </h1>
          <p>A few details, then your order is on its way.</p>
        </div>
      </section>

      <div className="checkout-page">
        <Grid container spacing={3}>
          <Grid item xs={12} md={8}>
            <Card>
              <CardContent sx={{ p: { xs: 2.5, md: 3.5 } }}>
                <Typography variant="h5" sx={{ fontFamily: "'Manrope', sans-serif", fontWeight: 800 }} gutterBottom>
                  Delivery address
                </Typography>
                <Box component="form" onSubmit={handlePlaceOrder} noValidate>
                  <Grid container spacing={2} sx={{ mt: 0.5 }}>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        fullWidth
                        required
                        name="fullName"
                        label="Full name"
                        value={shippingAddress.fullName}
                        onChange={handleChange}
                        inputProps={{ maxLength: 120 }}
                        autoComplete="name"
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        fullWidth
                        required
                        name="phone"
                        label="Phone number"
                        value={shippingAddress.phone}
                        onChange={handleChange}
                        inputProps={{ maxLength: 120 }}
                        autoComplete="tel"
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <FormControl fullWidth required>
                        <InputLabel id="checkout-country-label" htmlFor="checkout-country-input">
                          Country
                        </InputLabel>
                        <Select
                          labelId="checkout-country-label"
                          id="checkout-country"
                          name="country"
                          label="Country"
                          value={shippingAddress.country}
                          onChange={handleChange}
                          inputProps={{
                            id: "checkout-country-input",
                            autoComplete: "country-name",
                          }}
                        >
                          {COUNTRIES.map((countryName) => (
                            <MenuItem key={countryName} value={countryName}>
                              {countryName}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        fullWidth
                        required
                        name="zipCode"
                        label="PIN code"
                        value={shippingAddress.zipCode}
                        onChange={handleChange}
                        inputProps={{ maxLength: 10 }}
                        autoComplete="postal-code"
                        helperText={
                          pincodeStatus.text ||
                          (shippingAddress.country === "India"
                            ? "Enter 6-digit PIN code to auto-fill location"
                            : "Enter postal / ZIP code")
                        }
                        FormHelperTextProps={{
                          sx: {
                            color:
                              pincodeStatus.type === "success"
                                ? "#1d6b42"
                                : pincodeStatus.type === "warning"
                                  ? "#9c5600"
                                  : undefined,
                            fontWeight: pincodeStatus.text ? 600 : 400,
                          },
                        }}
                        InputProps={{
                          endAdornment: (
                            <InputAdornment position="end">
                              {pincodeLoading ? (
                                <CircularProgress size={16} sx={{ color: "#ff633e" }} />
                              ) : (
                                <FiMapPin color="#77716c" aria-hidden="true" />
                              )}
                            </InputAdornment>
                          ),
                        }}
                      />
                    </Grid>
                    <Grid item xs={12}>
                      <TextField
                        fullWidth
                        required
                        name="address"
                        label="Street address"
                        value={shippingAddress.address}
                        onChange={handleChange}
                        inputProps={{ maxLength: 500 }}
                        autoComplete="street-address"
                        placeholder="House / Flat no., Building, Locality"
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        fullWidth
                        required
                        name="city"
                        label="City"
                        value={shippingAddress.city}
                        onChange={handleChange}
                        inputProps={{ maxLength: 120 }}
                        autoComplete="address-level2"
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      {shippingAddress.country === "India" ? (
                        <FormControl fullWidth required>
                          <InputLabel id="checkout-state-label" htmlFor="checkout-state-input">
                            State
                          </InputLabel>
                          <Select
                            labelId="checkout-state-label"
                            id="checkout-state"
                            name="state"
                            label="State"
                            value={shippingAddress.state}
                            onChange={handleChange}
                            inputProps={{
                              id: "checkout-state-input",
                              autoComplete: "address-level1",
                            }}
                          >
                            {stateOptions.map((stateName) => (
                              <MenuItem key={stateName} value={stateName}>
                                {stateName}
                              </MenuItem>
                            ))}
                          </Select>
                        </FormControl>
                      ) : (
                        <TextField
                          fullWidth
                          required
                          name="state"
                          label="State / Province"
                          value={shippingAddress.state}
                          onChange={handleChange}
                          inputProps={{ maxLength: 120 }}
                          autoComplete="address-level1"
                        />
                      )}
                    </Grid>
                  </Grid>

                  <Divider sx={{ my: 3 }} />
                  <Typography variant="h5" sx={{ fontFamily: "'Manrope', sans-serif", fontWeight: 800 }} gutterBottom>
                    Payment method
                  </Typography>
                  <Alert severity="info" sx={{ mb: 2, borderRadius: "12px" }}>
                    Cash on Delivery is currently the only enabled payment method. Online payments will appear only after a verified payment provider is integrated.
                  </Alert>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 3 }}>
                    <Typography fontWeight={700}>Cash on Delivery</Typography>
                    <Typography color="text.secondary" variant="body2">
                      Pay when your order arrives
                    </Typography>
                  </Box>

                  <button
                    type="submit"
                    className="sx-pill-btn sx-pill-btn--accent"
                    disabled={loading}
                    style={{ width: "100%", padding: "15px 22px", fontSize: 15 }}
                  >
                    {loading ? <CircularProgress size={22} color="inherit" /> : "Place order"}
                  </button>
                </Box>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={4}>
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Typography variant="h5" sx={{ fontFamily: "'Manrope', sans-serif", fontWeight: 800 }} gutterBottom>
                  Order summary
                </Typography>
                {cart.map((item) => (
                  <Box
                    key={item.productId || item.id}
                    sx={{ display: "flex", justifyContent: "space-between", gap: 2, py: 1 }}
                  >
                    <Typography variant="body2">
                      {item.name} × {item.quantity}
                    </Typography>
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
                  <Typography variant="h6" fontWeight={800}>
                    ₹{estimate.total.toFixed(2)}
                  </Typography>
                </Box>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
                  Final price is calculated and confirmed by the server when the order is placed.
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </div>
    </div>
  );
}
