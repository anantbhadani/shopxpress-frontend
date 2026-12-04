import React, { useEffect, useState, useContext } from "react";
import { Link, useNavigate } from "react-router-dom";
import useStore from "../store/useStore";
import { AuthContext } from "../context/AuthContext";
import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from "@mui/material";
import {
  FiArrowRight,
  FiChevronRight,
  FiLogIn,
  FiMinus,
  FiPlus,
  FiShoppingBag,
  FiTrash2,
} from "react-icons/fi";
import { toast } from "react-toastify";
import fallbackProductImage from "../assets/bg-home.jpeg";

const Cart = () => {
  const navigate = useNavigate();
  const { userId, isAuthenticated, authLoading } = useContext(AuthContext);
  const {
    cart,
    fetchCart,
    addToCart,
    removeFromCart,
    decrementCartItem,
    clearCart,
    isLoading,
  } = useStore((state) => state);

  const [openClearDialog, setOpenClearDialog] = useState(false);
  const [localError, setLocalError] = useState(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [showLoginDialog, setShowLoginDialog] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    const loadCartData = async () => {
      setInitialLoading(true);
      setLocalError(null);
      try {
        if (isAuthenticated && userId) {
          await fetchCart();
        } else {
          const localCart = localStorage.getItem("cart");
          if (localCart) {
            const parsedCart = JSON.parse(localCart);
            const guestItems = Array.isArray(parsedCart) ? parsedCart : [];
            useStore.setState({ cart: guestItems });
            if (guestItems.length > 0) setShowLoginDialog(true);
          }
        }
      } catch (err) {
        if (active) setLocalError(err.message || "Failed to load your cart.");
      } finally {
        if (active) setInitialLoading(false);
      }
    };
    loadCartData();
    return () => {
      active = false;
    };
  }, [authLoading, isAuthenticated, userId, fetchCart]);

  useEffect(() => {
    if (cart) {
      localStorage.setItem("cart", JSON.stringify(cart));
    }
  }, [cart]);

  const handleAddItem = async (productId) => {
    try {
      await addToCart(productId);
      setLocalError(null);
    } catch (err) {
      setLocalError(err.message || "Unable to add this item.");
    }
  };

  const handleDecrementItem = async (productId) => {
    try {
      await decrementCartItem(productId);
      setLocalError(null);
    } catch (err) {
      setLocalError(err.message || "Unable to update this item.");
    }
  };

  const handleRemoveItem = async (productId) => {
    try {
      await removeFromCart(productId);
      setLocalError(null);
    } catch (err) {
      setLocalError(err.message || "Unable to remove this item.");
    }
  };

  const handleClearCart = async () => {
    if (isAuthenticated && userId) {
      setLocalError(null);
      try {
        await clearCart();
        setOpenClearDialog(false);
        toast.success("Cart cleared successfully!");
      } catch (error) {
        setLocalError(error.message || "Failed to clear cart. Please try again.");
      }
    } else {
      setLocalError("User is not authenticated.");
    }
  };

  const subtotal = cart.reduce((acc, item) => {
    const price = Number(item.price) || 0;
    const quantity = Number(item.quantity) || 0;
    return acc + price * quantity;
  }, 0);

  const tax = subtotal * 0.1;
  const shipping = cart.length > 0 ? 50 : 0;
  const grandTotal = subtotal + tax + shipping;

  return (
    <div className="page-shell">
      <Dialog
        open={showLoginDialog}
        onClose={() => setShowLoginDialog(false)}
        PaperProps={{ className: "sx-dialog-paper" }}
      >
        <DialogTitle sx={{ fontFamily: "'Manrope', sans-serif", fontWeight: 800 }}>
          Login Required
        </DialogTitle>
        <DialogContent>
          <Typography variant="body1" gutterBottom>
            You need to be logged in to view and manage your cart.
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Your cart items will be saved and available after you log in.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => setShowLoginDialog(false)} sx={{ color: "#211d1b" }}>
            Continue Shopping
          </Button>
          <button
            type="button"
            className="sx-pill-btn sx-pill-btn--accent"
            onClick={() => {
              setShowLoginDialog(false);
              navigate("/login");
            }}
          >
            <FiLogIn aria-hidden="true" /> Login
          </button>
        </DialogActions>
      </Dialog>

      <section className="page-hero">
        <div className="page-hero__orb" aria-hidden="true" />
        <div className="page-hero__grid" aria-hidden="true" />
        <div className="page-hero__inner">
          <nav className="page-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <FiChevronRight aria-hidden="true" />
            <span aria-current="page">Shopping Bag</span>
          </nav>
          <div className="page-hero__row">
            <div>
              <span className="eyebrow eyebrow--dark">
                <span className="eyebrow-dot" /> YOUR BAG
              </span>
              <h1>
                Your <em>Cart</em> ({cart.length} {cart.length === 1 ? "item" : "items"})
              </h1>
              <p>Review your picks before heading to Cash on Delivery checkout.</p>
            </div>
            <Link to="/products" className="sx-pill-btn sx-pill-btn--ghost">
              Continue shopping <FiArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <div className="cart-page">
        {initialLoading || isLoading ? (
          <div style={{ display: "grid", placeItems: "center", minHeight: 320, textAlign: "center" }}>
            <div>
              <CircularProgress size={48} sx={{ color: "#ff633e" }} />
              <p style={{ marginTop: 16, color: "#6c635c", fontWeight: 600 }}>Loading your cart...</p>
            </div>
          </div>
        ) : localError ? (
          <div className="sx-card sx-card--pad" style={{ textAlign: "center", maxWidth: 520, margin: "24px auto" }}>
            <p style={{ color: "#b43c25", fontWeight: 700, margin: "0 0 16px" }}>{localError}</p>
            <button type="button" className="sx-pill-btn sx-pill-btn--accent" onClick={() => fetchCart()}>
              Try again
            </button>
          </div>
        ) : cart.length === 0 ? (
          <div className="sx-card sx-card--pad" style={{ textAlign: "center", maxWidth: 520, margin: "24px auto", padding: "48px 24px" }}>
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
            <h2 style={{ fontFamily: "Manrope, sans-serif", fontSize: 22, fontWeight: 800, margin: "0 0 8px" }}>
              Your cart is empty
            </h2>
            <p style={{ color: "#77716c", fontSize: 14, margin: "0 0 22px" }}>
              Explore our collection to find everyday favourites you will love.
            </p>
            <button
              type="button"
              className="sx-pill-btn sx-pill-btn--accent"
              onClick={() => navigate("/products")}
            >
              Browse products <FiArrowRight aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="sx-cart-grid">
            <div>
              {cart.map((item) => (
                <div className="sx-card sx-cart-item" key={item.productId}>
                  <img
                    src={item.imageUrl || fallbackProductImage}
                    alt={item.name}
                    className="sx-cart-thumb"
                  />
                  <div className="sx-cart-info">
                    <h3>{item.name}</h3>
                    <p className="sx-cart-price">Price: ₹{Number(item.price || 0).toFixed(2)}</p>
                    <div className="sx-qty-stepper">
                      <button
                        type="button"
                        className="sx-qty-btn"
                        aria-label={`Decrease quantity of ${item.name}`}
                        onClick={() => handleDecrementItem(item.productId)}
                        disabled={item.quantity <= 1}
                      >
                        <FiMinus size={13} />
                      </button>
                      <span style={{ fontWeight: 800, fontSize: 14, minWidth: 18, textAlign: "center" }}>
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        className="sx-qty-btn"
                        aria-label={`Increase quantity of ${item.name}`}
                        onClick={() => handleAddItem(item.productId)}
                      >
                        <FiPlus size={13} />
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="sx-pill-btn sx-pill-btn--danger"
                    style={{ padding: "8px 12px" }}
                    aria-label={`Remove ${item.name}`}
                    onClick={() => handleRemoveItem(item.productId)}
                  >
                    <FiTrash2 size={15} />
                  </button>
                </div>
              ))}
            </div>

            <aside className="sx-card sx-card--pad" aria-label="Cart summary">
              <h2 style={{ fontFamily: "Manrope, sans-serif", fontSize: 20, fontWeight: 800, margin: "0 0 16px" }}>
                Order Summary
              </h2>
              <div className="sx-summary-row">
                <span>Subtotal</span>
                <span>Subtotal: ₹{subtotal.toFixed(2)}</span>
              </div>
              <div className="sx-summary-row">
                <span>Sales Tax (10%)</span>
                <span>Sales Tax (10%): ₹{tax.toFixed(2)}</span>
              </div>
              <div className="sx-summary-row">
                <span>Shipping</span>
                <span>₹{shipping.toFixed(2)}</span>
              </div>
              <div className="sx-summary-total">
                <span>Grand Total</span>
                <span>Grand Total: ₹{grandTotal.toFixed(2)}</span>
              </div>

              <div style={{ display: "grid", gap: 10, marginTop: 22 }}>
                <button
                  type="button"
                  className="sx-pill-btn sx-pill-btn--accent"
                  style={{ width: "100%", padding: "14px 20px" }}
                  onClick={() => navigate("/checkout")}
                >
                  Checkout <FiArrowRight aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="sx-pill-btn sx-pill-btn--danger"
                  style={{ width: "100%" }}
                  onClick={() => setOpenClearDialog(true)}
                >
                  Clear Cart
                </button>
              </div>
            </aside>
          </div>
        )}

        <Dialog
          open={openClearDialog}
          onClose={() => setOpenClearDialog(false)}
          PaperProps={{ className: "sx-dialog-paper" }}
        >
          <DialogTitle sx={{ fontFamily: "'Manrope', sans-serif", fontWeight: 800 }}>
            Clear Cart
          </DialogTitle>
          <DialogContent>
            <Typography>Are you sure you want to clear all items from your cart?</Typography>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
            <button
              type="button"
              className="sx-pill-btn sx-pill-btn--ghost"
              onClick={() => setOpenClearDialog(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="sx-pill-btn sx-pill-btn--danger"
              onClick={handleClearCart}
            >
              Clear Cart
            </button>
          </DialogActions>
        </Dialog>
      </div>
    </div>
  );
};

export default Cart;
