import React, { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  FiAlertCircle,
  FiArrowRight,
  FiChevronRight,
  FiEye,
  FiMinus,
  FiPackage,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiShoppingBag,
  FiStar,
} from "react-icons/fi";
import { auth } from "../firebase";
import useStore from "../store/useStore";
import { toast } from "react-toastify";
import ProductModal from "./ProductModal";
import SearchAndFilter from "./SearchAndFilter";
import axios from "axios";
import { API_URL } from "../config/env";
import fallbackProductImage from "../assets/bg-home.jpeg";
import "react-toastify/dist/ReactToastify.css";
import "../styles/products.css";

const DEFAULT_FILTERS = {
  category: "",
  minPrice: 0,
  maxPrice: 10000,
  inStock: "",
};

const SKELETON_ITEMS = Array.from({ length: 8 }, (_, index) => index);

const ProductCard = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sortBy, setSortBy] = useState("");
  const [desktopFiltersOpen, setDesktopFiltersOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [pendingProductId, setPendingProductId] = useState(null);
  const cart = useStore((state) => state.cart);
  const fetchCart = useStore((state) => state.fetchCart);
  const addToCart = useStore((state) => state.addToCart);
  const decrementCartItem = useStore((state) => state.decrementCartItem);

  useEffect(() => {
    if (auth?.currentUser) {
      fetchCart().catch(() => {});
    }
  }, [fetchCart]);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setFetchError(false);
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.append("query", searchQuery);
      if (filters.category) params.append("category", filters.category);
      if (filters.minPrice > 0) params.append("minPrice", filters.minPrice);
      if (filters.maxPrice < 10000) params.append("maxPrice", filters.maxPrice);
      if (filters.inStock) params.append("inStock", filters.inStock);
      if (sortBy) params.append("sortBy", sortBy);

      const response = await axios.get(`${API_URL}/products?${params.toString()}`);
      setProducts(Array.isArray(response.data?.products) ? response.data.products : []);
    } catch (error) {
      console.error("Error fetching products:", error);
      setFetchError(true);
      setProducts([]);
      toast.error("Failed to load products. Please try again later.");
    } finally {
      setLoading(false);
    }
  }, [searchQuery, filters, sortBy]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleClearAll = () => {
    setSearchQuery("");
    setFilters(DEFAULT_FILTERS);
    setSortBy("");
  };

  const handleToggleFilters = () => {
    if (typeof window !== "undefined" && window.innerWidth < 900) {
      setMobileDrawerOpen((open) => !open);
    } else {
      setDesktopFiltersOpen((open) => !open);
    }
  };

  const handleAddToCart = async (product) => {
    if (!auth?.currentUser) {
      toast.info("Sign in to add items to your bag.");
      navigate("/login", { state: { from: location.pathname } });
      return;
    }
    setPendingProductId(product.id);
    try {
      await addToCart(product.id);
    } catch (error) {
      toast.error(error.message || "Unable to add this item to your cart.");
    } finally {
      setPendingProductId(null);
    }
  };

  const handleDecrementCartItem = async (productId) => {
    if (!auth?.currentUser) return;
    setPendingProductId(productId);
    try {
      await decrementCartItem(productId);
    } catch (error) {
      toast.error(error.message || "Unable to update cart quantity.");
    } finally {
      setPendingProductId(null);
    }
  };

  const handleProductClick = (product) => {
    setSelectedProduct(product);
    setModalOpen(true);
  };

  const isNewProduct = (product) => {
    if (!product.createdAt) return false;
    const createdDate = product.createdAt?.toDate
      ? product.createdAt.toDate()
      : product.createdAt?._seconds
        ? new Date(product.createdAt._seconds * 1000)
        : new Date(product.createdAt);
    const daysSinceCreation = (new Date() - createdDate) / (1000 * 60 * 60 * 24);
    return Number.isFinite(daysSinceCreation) && daysSinceCreation <= 7;
  };

  const hasActiveFilters = Boolean(
    searchQuery ||
      filters.category ||
      filters.minPrice > 0 ||
      filters.maxPrice < 10000 ||
      filters.inStock ||
      sortBy
  );

  return (
    <div className="shop-page">
      {/* Compact Editorial Intro Header */}
      <section className="shop-hero">
        <div className="shop-hero__orb shop-hero__orb--one" aria-hidden="true" />
        <div className="shop-hero__orb shop-hero__orb--two" aria-hidden="true" />
        <div className="shop-hero__grid" aria-hidden="true" />
        <div className="shop-hero__inner">
          <nav className="shop-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span className="shop-breadcrumb__sep" aria-hidden="true">
              <FiChevronRight />
            </span>
            <span aria-current="page">Shop All</span>
          </nav>

          <div className="shop-hero__row">
            <div className="shop-hero__copy">
              <span className="eyebrow eyebrow--dark">
                <span className="eyebrow-dot" /> THE SHOPXPRESS COLLECTION
              </span>
              <h1>
                Discover your next <em>favourite.</em>
              </h1>
              <p>
                Thoughtful everyday picks, honest pricing, and quick doorstep delivery—curated in one bright place.
              </p>
            </div>

            {!loading && !fetchError && (
              <div className="shop-count-pill" aria-live="polite">
                <span className="shop-count-pill__dot" aria-hidden="true" />
                <span>
                  {products.length} {products.length === 1 ? "product" : "products"}{" "}
                  {hasActiveFilters ? "found" : "available"}
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="shop-container">
        <SearchAndFilter
          searchQuery={searchQuery}
          filters={filters}
          sortBy={sortBy}
          onSearch={setSearchQuery}
          onFilterChange={setFilters}
          onSortChange={setSortBy}
          onClearAll={handleClearAll}
          isDesktopSidebarOpen={desktopFiltersOpen}
          onToggleFilters={handleToggleFilters}
          mobileDrawerOpen={mobileDrawerOpen}
          onCloseMobileDrawer={() => setMobileDrawerOpen(false)}
        >
          {loading ? (
            <div className="shop-grid" aria-busy="true" aria-label="Loading products">
              {SKELETON_ITEMS.map((item) => (
                <div className="product-skeleton" key={item}>
                  <div className="product-skeleton__media" />
                  <div className="product-skeleton__body">
                    <div className="product-skeleton__line product-skeleton__line--short" />
                    <div className="product-skeleton__line" />
                    <div className="product-skeleton__line product-skeleton__line--short" />
                    <div className="product-skeleton__line product-skeleton__line--btn" />
                  </div>
                </div>
              ))}
            </div>
          ) : fetchError ? (
            <div className="shop-state-card" role="alert">
              <div className="shop-state-card__icon" aria-hidden="true">
                <FiAlertCircle />
              </div>
              <h2>Unable to load products</h2>
              <p>
                We could not reach the store catalogue right now. Please check your connection and try again.
              </p>
              <button type="button" className="shop-state-card__btn" onClick={loadProducts}>
                <FiRefreshCw aria-hidden="true" />
                <span>Try again</span>
              </button>
            </div>
          ) : products.length === 0 ? (
            <div className="shop-state-card">
              <div className="shop-state-card__icon" aria-hidden="true">
                {hasActiveFilters ? <FiSearch /> : <FiPackage />}
              </div>
              <h2>
                {hasActiveFilters
                  ? "No products found matching your criteria."
                  : "Our shelves are being restocked"}
              </h2>
              <p>
                {hasActiveFilters
                  ? "Try clearing one or more filters, broadening your price range, or searching with a different keyword."
                  : "There are no products in the catalogue right now. Please check back shortly."}
              </p>
              {hasActiveFilters ? (
                <button type="button" className="shop-state-card__btn" onClick={handleClearAll}>
                  Clear Filters
                </button>
              ) : (
                <button type="button" className="shop-state-card__btn" onClick={loadProducts}>
                  <FiRefreshCw aria-hidden="true" />
                  <span>Refresh catalogue</span>
                </button>
              )}
            </div>
          ) : (
            <div className="shop-grid">
              {products.map((product) => {
                const isSoldOut = product.quantity === 0;
                const availableStock = Math.max(0, Number(product.quantity) || 0);
                const perUserCap = Number(product.maxPerUser || product.maxQuantity || 0);
                const maxAllowedQty =
                  perUserCap > 0 ? Math.min(availableStock, perUserCap) : availableStock;
                const cartEntry = cart.find((item) => item.productId === product.id);
                const cartQty = Number(cartEntry?.quantity) || 0;
                const atQtyLimit = maxAllowedQty > 0 && cartQty >= maxAllowedQty;
                const isUpdating = pendingProductId === product.id;
                const hasReviews =
                  Number(product.reviewCount) > 0 && Number(product.averageRating) > 0;
                const description = product.desc || product.description || "";

                return (
                  <article className="product-card" key={product.id}>
                    <div className="product-card__media">
                      {isNewProduct(product) && (
                        <span className="product-card__badge-new">NEW</span>
                      )}
                      <button
                        type="button"
                        className="product-card__image-trigger"
                        onClick={() => handleProductClick(product)}
                        aria-label={`View details for ${product.name}`}
                      >
                        <img
                          src={product.imageUrl || fallbackProductImage}
                          alt={product.name}
                          className="product-card__img"
                          loading="lazy"
                        />
                      </button>
                      <button
                        type="button"
                        className="product-card__quick-view"
                        onClick={() => handleProductClick(product)}
                        aria-label={`Quick view ${product.name}`}
                      >
                        <FiEye size={16} aria-hidden="true" />
                      </button>
                    </div>

                    <div className="product-card__body">
                      <div className="product-card__meta">
                        <span className="product-card__category">
                          {product.category || "ShopXpress"}
                        </span>
                        {hasReviews && (
                          <span
                            className="product-card__rating"
                            aria-label={`Rated ${Number(product.averageRating).toFixed(1)} out of 5 from ${product.reviewCount} reviews`}
                          >
                            <FiStar size={12} aria-hidden="true" />
                            <span>
                              {Number(product.averageRating).toFixed(1)} ({product.reviewCount})
                            </span>
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        className="product-card__title-btn"
                        onClick={() => handleProductClick(product)}
                      >
                        <h2 className="product-card__title">{product.name}</h2>
                      </button>

                      {description && <p className="product-card__desc">{description}</p>}

                      <div className="product-card__footer">
                        <div className="product-card__price-row">
                          <span className="product-card__price">₹{product.price}</span>
                          <span
                            className={`product-card__stock ${
                              isSoldOut ? "product-card__stock--out" : "product-card__stock--in"
                            }`}
                          >
                            {isSoldOut
                              ? "Sold Out"
                              : product.quantity <= 5
                                ? `Only ${product.quantity} left`
                                : "In Stock"}
                          </span>
                        </div>

                        {cartQty > 0 ? (
                          <div className="product-card__cart-controls">
                            <div className="product-card__qty-bar" role="group" aria-label={`Quantity controls for ${product.name}`}>
                              <button
                                type="button"
                                className="product-card__qty-btn"
                                onClick={() => handleDecrementCartItem(product.id)}
                                disabled={isUpdating}
                                aria-label={`Decrease quantity of ${product.name}`}
                              >
                                <FiMinus size={14} aria-hidden="true" />
                              </button>
                              <span className="product-card__qty-value">
                                {atQtyLimit ? `${cartQty} (Max)` : `${cartQty} in cart`}
                              </span>
                              <button
                                type="button"
                                className="product-card__qty-btn"
                                onClick={() => handleAddToCart(product)}
                                disabled={isUpdating || atQtyLimit}
                                title={atQtyLimit ? "Maximum quantity reached" : "Increase quantity"}
                                aria-label={`Increase quantity of ${product.name}`}
                              >
                                <FiPlus size={14} aria-hidden="true" />
                              </button>
                            </div>
                            <button
                              type="button"
                              className={`product-card__go-cart ${atQtyLimit ? "product-card__go-cart--primary" : ""}`}
                              onClick={() => navigate("/cart")}
                            >
                              <span>Go to Cart</span>
                              <FiArrowRight size={13} aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="product-card__cta"
                            onClick={() => handleAddToCart(product)}
                            disabled={isSoldOut || isUpdating}
                          >
                            <FiShoppingBag size={15} aria-hidden="true" />
                            <span>{isSoldOut ? "Sold Out" : isUpdating ? "Adding..." : "Add to Cart"}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </SearchAndFilter>
      </div>

      {/* Product Modal */}
      <ProductModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setSelectedProduct(null);
        }}
        product={selectedProduct}
      />
    </div>
  );
};

export default ProductCard;
