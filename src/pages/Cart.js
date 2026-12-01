import React, { useEffect, useState, useContext } from "react";
import { useNavigate } from "react-router-dom";
import useStore from "../store/useStore"; // Zustand store
import { AuthContext } from "../context/AuthContext"; // Authentication context
import {
  Card,
  CardMedia,
  CardContent,
  Typography,
  Button,
  Grid,
  IconButton,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  CircularProgress,
  Box,
} from "@mui/material";
import { Add, Remove, Delete, Login } from "@mui/icons-material";
import { toast } from "react-toastify"; // Import toast for notifications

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
  } = useStore((state) => state); // Get Zustand state and actions

  const [openClearDialog, setOpenClearDialog] = useState(false);
  const [localError, setLocalError] = useState(null); // Local state for user-facing errors
  const [initialLoading, setInitialLoading] = useState(true); // Track initial load
  const [showLoginDialog, setShowLoginDialog] = useState(false);

  // The authenticated Firestore cart is authoritative after sign-in.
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
    return () => { active = false; };
  }, [authLoading, isAuthenticated, userId, fetchCart]);

  // Store cart in localStorage whenever it updates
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

      // Set loading state directly from Zustand
      // useStore.setState({ isLoading: true }); // Set isLoading to true for progress indication

      try {
        await clearCart();
        setOpenClearDialog(false); // Close the confirmation dialog
        toast.success("Cart cleared successfully!");
      } catch (error) {
        setLocalError(error.message || "Failed to clear cart. Please try again.");
      } finally {
        // useStore.setState({ isLoading: false }); // Reset loading state when done
      }
    } else {
      setLocalError("User is not authenticated.");
    }
  };

  // Calculate totals
  const subtotal = cart.reduce((acc, item) => {
    const price = Number(item.price) || 0;
    const quantity = Number(item.quantity) || 0;
    return acc + price * quantity;
  }, 0);

  const tax = subtotal * 0.1; // Assume 10% sales tax
  const shipping = cart.length > 0 ? 50 : 0;
  const grandTotal = subtotal + tax + shipping;

  // Login Dialog
  const handleLoginDialogClose = () => {
    setShowLoginDialog(false);
  };

  const handleLogin = () => {
    setShowLoginDialog(false);
    navigate("/");
  };

  return (
    <>
      {/* Login Dialog */}
      <Dialog open={showLoginDialog} onClose={handleLoginDialogClose}>
        <DialogTitle>
          <Box display="flex" alignItems="center" gap={1}>
            <Login color="primary" />
            <Typography variant="h6">Login Required</Typography>
          </Box>
        </DialogTitle>
        <DialogContent>
          <Typography variant="body1" gutterBottom>
            You need to be logged in to view and manage your cart.
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Your cart items will be saved and available after you log in.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleLoginDialogClose} color="secondary">
            Continue Shopping
          </Button>
          <Button onClick={handleLogin} variant="contained" color="primary" startIcon={<Login />}>
            Login
          </Button>
        </DialogActions>
      </Dialog>

      <div style={{ padding: "20px", maxWidth: "900px", margin: "auto", marginTop: "80px" }}>
        <Typography variant="h4" align="center" gutterBottom>
          Your Cart ({cart.length} items)
        </Typography>

      {initialLoading || isLoading ? (
        <Box
          display="flex"
          flexDirection="column"
          justifyContent="center"
          alignItems="center"
          minHeight="400px"
        >
          <CircularProgress size={60} />
          <Typography variant="body1" style={{ marginTop: 20 }}>
            Loading your cart...
          </Typography>
        </Box>
      ) : localError ? (
        <Typography align="center" color="error">
          {localError}
        </Typography>
      ) : cart.length === 0 ? (
        <Typography align="center" style={{ fontSize: "18px", color: "#888" }}>
          Your cart is empty
        </Typography>
      ) : (
        <>
          {cart.map((item) => (
            <Card key={item.productId} sx={{ display: "flex", mb: 2, p: 2 }}>
              <CardMedia
                component="img"
                image={item.imageUrl}
                alt={item.name}
                sx={{ width: 100, height: 100, objectFit: "cover", borderRadius: 1 }}
              />
              <CardContent sx={{ flex: "1 0 auto" }}>
                <Typography variant="h6">{item.name}</Typography>
                <Typography variant="body2" color="textSecondary">
                  Price: Rs.{Number(item.price || 0).toFixed(2)}
                </Typography>

                {/* Quantity Control */}
                <Grid container alignItems="center" spacing={1} sx={{ mt: 1 }}>
                  <Grid item>
                    <IconButton
                      size="small"
                      color="primary"
                      onClick={() => handleDecrementItem(item.productId)}
                      disabled={item.quantity <= 1}
                    >
                      <Remove />
                    </IconButton>
                  </Grid>
                  <Grid item>
                    <Typography variant="body1">{item.quantity}</Typography>
                  </Grid>
                  <Grid item>
                    <IconButton
                      size="small"
                      color="primary"
                      onClick={() => handleAddItem(item.productId)}
                    >
                      <Add />
                    </IconButton>
                  </Grid>
                </Grid>
              </CardContent>

              {/* Remove Item */}
              <IconButton
                color="error"
                onClick={() => handleRemoveItem(item.productId)}
                sx={{ alignSelf: "center" }}
              >
                <Delete />
              </IconButton>
            </Card>
          ))}

          <Divider sx={{ my: 2 }} />

          {/* Cart Summary */}
          <div style={{ textAlign: "right", marginBottom: "20px" }}>
            <Typography variant="h6">Subtotal: Rs.{subtotal.toFixed(2)}</Typography>
            <Typography variant="body2" color="textSecondary">
              Sales Tax (10%): Rs.{tax.toFixed(2)}
            </Typography>
            <Typography variant="h5" fontWeight="bold">
              Grand Total: Rs.{grandTotal.toFixed(2)}
            </Typography>
          </div>

          {/* Checkout & Clear Cart Buttons */}
          <Grid container spacing={2} justifyContent="flex-end">
            <Grid item>
              <Button 
                variant="contained" 
                color="primary" 
                size="large"
                onClick={() => navigate("/checkout")}
              >
                Checkout
              </Button>
            </Grid>
            <Grid item>
              <Button
                variant="contained"
                color="error"
                size="large"
                onClick={() => setOpenClearDialog(true)}
              >
                Clear Cart
              </Button>
            </Grid>
          </Grid>
        </>
      )}

      {/* Confirmation Dialog for Clearing Cart */}
      <Dialog open={openClearDialog} onClose={() => setOpenClearDialog(false)}>
        <DialogTitle>Clear Cart</DialogTitle>
        <DialogContent>
          <Typography>Are you sure you want to clear all items from your cart?</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenClearDialog(false)} color="primary">
            Cancel
          </Button>
          <Button onClick={handleClearCart} color="error">
            Clear Cart
          </Button>
        </DialogActions>
      </Dialog>
      </div>
    </>
  );
};

export default Cart;
