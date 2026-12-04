import React, { useState, useEffect, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { auth } from "../firebase";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  Grid,
  Rating,
  Avatar,
  Chip,
  Divider,
  CircularProgress,
  IconButton,
} from "@mui/material";
import { FiArrowRight, FiMinus, FiPlus, FiShoppingBag, FiX } from "react-icons/fi";
import { toast } from "react-toastify";
import useStore from "../store/useStore";
import axios from "axios";
import { API_URL } from "../config/env";
import fallbackProductImage from "../assets/bg-home.jpeg";

const ProductModal = ({ open, onClose, product }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [reviews, setReviews] = useState([]);
  const [averageRating, setAverageRating] = useState(0);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [updatingCart, setUpdatingCart] = useState(false);
  const cart = useStore((state) => state.cart);
  const addToCart = useStore((state) => state.addToCart);
  const decrementCartItem = useStore((state) => state.decrementCartItem);

  const loadReviews = useCallback(async () => {
    if (!product?.id) return;

    setLoadingReviews(true);
    try {
      const response = await axios.get(`${API_URL}/products/${product.id}/reviews`);
      const reviewsData = response.data.reviews || [];
      setReviews(reviewsData);

      if (reviewsData.length > 0) {
        const sum = reviewsData.reduce((acc, review) => acc + (review.rating || 0), 0);
        setAverageRating(sum / reviewsData.length);
      } else {
        setAverageRating(0);
      }
    } catch (error) {
      console.error("Error loading reviews:", error);
      setReviews([]);
      setAverageRating(0);
    } finally {
      setLoadingReviews(false);
    }
  }, [product?.id]);

  useEffect(() => {
    if (open && product) {
      loadReviews();
    }
  }, [open, product, loadReviews]);

  const handleAddToCart = async () => {
    if (product.quantity === 0) {
      toast.error("Product is out of stock!");
      return;
    }
    if (!auth?.currentUser) {
      toast.info("Sign in to add items to your bag.");
      onClose();
      navigate("/login", { state: { from: location.pathname } });
      return;
    }
    setUpdatingCart(true);
    try {
      await addToCart(product.id);
    } catch (error) {
      toast.error(error.message || "Unable to add this item to your cart.");
    } finally {
      setUpdatingCart(false);
    }
  };

  const handleDecrement = async () => {
    if (!auth?.currentUser) return;
    setUpdatingCart(true);
    try {
      await decrementCartItem(product.id);
    } catch (error) {
      toast.error(error.message || "Unable to update cart quantity.");
    } finally {
      setUpdatingCart(false);
    }
  };

  if (!product) return null;

  const availableStock = Math.max(0, Number(product.quantity) || 0);
  const perUserCap = Number(product.maxPerUser || product.maxQuantity || 0);
  const maxAllowedQty =
    perUserCap > 0 ? Math.min(availableStock, perUserCap) : availableStock;
  const cartItem = cart.find((item) => item.productId === product.id);
  const cartQty = Number(cartItem?.quantity) || 0;
  const atQtyLimit = maxAllowedQty > 0 && cartQty >= maxAllowedQty;

  const isNewProduct = () => {
    if (!product.createdAt) return false;
    const createdDate = product.createdAt?.toDate
      ? product.createdAt.toDate()
      : product.createdAt?._seconds
        ? new Date(product.createdAt._seconds * 1000)
        : new Date(product.createdAt);
    const daysSinceCreation = (new Date() - createdDate) / (1000 * 60 * 60 * 24);
    return Number.isFinite(daysSinceCreation) && daysSinceCreation <= 7;
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      PaperProps={{ className: "product-modal__paper" }}
    >
      <DialogTitle sx={{ pb: 1 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" gap={2}>
          <Box display="flex" alignItems="center" gap={1.5} flexWrap="wrap">
            <Typography
              variant="h5"
              sx={{ fontFamily: "'Manrope', sans-serif", fontWeight: 800, color: "#211d1b" }}
            >
              {product.name}
            </Typography>
            {isNewProduct() && (
              <Chip
                label="NEW"
                size="small"
                sx={{
                  backgroundColor: "#211d1b",
                  color: "#ffbd59",
                  fontWeight: 800,
                  fontSize: "10px",
                  letterSpacing: "1px",
                }}
              />
            )}
          </Box>
          <IconButton onClick={onClose} aria-label="Close product details" size="small">
            <FiX />
          </IconButton>
        </Box>
      </DialogTitle>
      <DialogContent>
        <Grid container spacing={3} sx={{ pt: 1 }}>
          {/* Product Image */}
          <Grid item xs={12} md={6}>
            <div className="product-modal__img-wrap">
              <img
                src={product.imageUrl || fallbackProductImage}
                alt={product.name}
                className="product-modal__img"
              />
            </div>
          </Grid>

          {/* Product Details */}
          <Grid item xs={12} md={6}>
            <Box mb={2}>
              {product.category && (
                <Typography
                  variant="caption"
                  sx={{
                    display: "block",
                    color: "#9b5b42",
                    fontWeight: 800,
                    letterSpacing: "1.4px",
                    textTransform: "uppercase",
                    mb: 0.5,
                  }}
                >
                  {product.category}
                </Typography>
              )}
              <p className="product-modal__price">₹{product.price}</p>
              <Box display="flex" alignItems="center" mb={2}>
                <Rating value={averageRating} readOnly precision={0.5} size="small" />
                <Typography variant="body2" sx={{ ml: 1, color: "#77716c" }}>
                  ({reviews.length} {reviews.length === 1 ? "review" : "reviews"})
                </Typography>
              </Box>
              <span
                className={`product-card__stock ${
                  product.quantity > 0 ? "product-card__stock--in" : "product-card__stock--out"
                }`}
              >
                {product.quantity > 0 ? `In Stock (${product.quantity})` : "Out of Stock"}
              </span>
            </Box>

            <Divider sx={{ my: 2, borderColor: "rgba(33, 29, 27, 0.08)" }} />

            <Typography
              variant="subtitle2"
              sx={{ fontFamily: "'Manrope', sans-serif", fontWeight: 800, mb: 0.75 }}
            >
              Description
            </Typography>
            <Typography variant="body2" sx={{ color: "#6c635c", lineHeight: 1.65, mb: 3 }}>
              {product.description || product.desc || "No description available."}
            </Typography>

            {cartQty > 0 ? (
              <div className="product-modal__cart-controls">
                <div className="product-modal__qty-bar" role="group" aria-label={`Quantity controls for ${product.name}`}>
                  <button
                    type="button"
                    className="product-card__qty-btn"
                    onClick={handleDecrement}
                    disabled={updatingCart}
                    aria-label={`Decrease quantity of ${product.name}`}
                  >
                    <FiMinus size={16} aria-hidden="true" />
                  </button>
                  <span className="product-card__qty-value">
                    {atQtyLimit ? `${cartQty} (Max limit reached)` : `${cartQty} in cart`}
                  </span>
                  <button
                    type="button"
                    className="product-card__qty-btn"
                    onClick={handleAddToCart}
                    disabled={updatingCart || atQtyLimit}
                    aria-label={`Increase quantity of ${product.name}`}
                  >
                    <FiPlus size={16} aria-hidden="true" />
                  </button>
                </div>
                <button
                  type="button"
                  className="product-modal__cta"
                  onClick={() => {
                    onClose();
                    navigate("/cart");
                  }}
                >
                  <span>Go to Cart</span>
                  <FiArrowRight aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="product-modal__cta"
                onClick={handleAddToCart}
                disabled={product.quantity === 0 || updatingCart}
              >
                <FiShoppingBag aria-hidden="true" />
                <span>{product.quantity === 0 ? "Out of Stock" : updatingCart ? "Adding..." : "Add to Cart"}</span>
              </button>
            )}
          </Grid>

          {/* Reviews Section */}
          <Grid item xs={12}>
            <Divider sx={{ my: 1, borderColor: "rgba(33, 29, 27, 0.08)" }} />
            <Typography
              variant="h6"
              sx={{ fontFamily: "'Manrope', sans-serif", fontWeight: 800, mt: 2, mb: 1.5 }}
            >
              Customer Reviews
            </Typography>
            {loadingReviews ? (
              <Box display="flex" justifyContent="center" py={2}>
                <CircularProgress size={24} sx={{ color: "#ff633e" }} />
              </Box>
            ) : reviews.length === 0 ? (
              <Typography variant="body2" sx={{ color: "#77716c" }}>
                No reviews yet. Be the first to review this product!
              </Typography>
            ) : (
              <Box>
                {reviews.map((review, index) => (
                  <Box
                    key={index}
                    mb={2}
                    pb={2}
                    borderBottom="1px solid rgba(33, 29, 27, 0.08)"
                  >
                    <Box display="flex" alignItems="center" mb={1}>
                      <Avatar
                        sx={{
                          width: 32,
                          height: 32,
                          mr: 1,
                          bgcolor: "#211d1b",
                          color: "#ffbd59",
                          fontSize: "13px",
                          fontWeight: 800,
                        }}
                      >
                        {review.userName?.charAt(0)?.toUpperCase() || "U"}
                      </Avatar>
                      <Box flex={1}>
                        <Typography variant="body2" fontWeight="bold" color="#211d1b">
                          {review.userName || "Anonymous"}
                        </Typography>
                        <Rating value={review.rating} readOnly size="small" />
                      </Box>
                      <Typography variant="caption" color="#77716c">
                        {review.createdAt?.toDate
                          ? new Date(review.createdAt.toDate()).toLocaleDateString()
                          : "Recently"}
                      </Typography>
                    </Box>
                    <Typography variant="body2" color="#5f5751">
                      {review.comment || "No comment provided."}
                    </Typography>
                  </Box>
                ))}
              </Box>
            )}
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button
          onClick={onClose}
          sx={{
            borderRadius: "99px",
            textTransform: "none",
            fontWeight: 700,
            color: "#211d1b",
            px: 2.5,
          }}
        >
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ProductModal;
