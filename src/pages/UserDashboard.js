import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Alert,
  Avatar,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from "@mui/material";
import {
  FiArrowRight,
  FiCalendar,
  FiCheckCircle,
  FiChevronRight,
  FiCrop,
  FiEdit2,
  FiHeadphones,
  FiKey,
  FiMail,
  FiPackage,
  FiPhone,
  FiShield,
  FiShoppingBag,
  FiUser,
} from "react-icons/fi";
import { toast } from "react-toastify";
import axios from "axios";
import { onIdTokenChanged, updateProfile as updateFirebaseProfile } from "firebase/auth";
import { auth } from "../firebase";
import { API_URL } from "../config/env";
import ImageCropDialog from "../components/ImageCropDialog";

const formatTimestamp = (value) => {
  if (!value) return "Unavailable";
  const date = value?.toDate
    ? value.toDate()
    : value?._seconds
      ? new Date(value._seconds * 1000)
      : new Date(value);
  return Number.isNaN(date.getTime())
    ? "Unavailable"
    : date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
};

const UserDashboard = () => {
  const [user, setUser] = useState(null);
  const [authUser, setAuthUser] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [profileMissing, setProfileMissing] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editError, setEditError] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileImage, setProfileImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [cropSource, setCropSource] = useState(null);
  const [rawImageDataUrl, setRawImageDataUrl] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    mobile: "",
  });
  const navigate = useNavigate();

  const applyFallbackUser = useCallback((firebaseUser) => {
    const fallback = {
      name: firebaseUser?.displayName || localStorage.getItem("username") || "",
      email: firebaseUser?.email || localStorage.getItem("email") || "",
      mobile: "",
      profileImage: firebaseUser?.photoURL || null,
      createdAt: firebaseUser?.metadata?.creationTime || null,
    };
    setUser(fallback);
    setFormData({
      name: fallback.name,
      email: fallback.email,
      mobile: fallback.mobile,
    });
    setImagePreview(fallback.profileImage);
  }, []);

  const loadUserProfile = useCallback(async (_uid, firebaseUser = auth?.currentUser) => {
    try {
      const token = await firebaseUser?.getIdToken();
      const response = await axios.get(`${API_URL}/users/profile`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        validateStatus: (status) => (status >= 200 && status < 300) || status === 404,
      });

      if (response.status === 404 || !response.data?.user) {
        setProfileMissing(true);
        applyFallbackUser(firebaseUser);
        return;
      }

      setProfileMissing(false);
      setUser(response.data.user);
      setFormData({
        name: response.data.user.name || "",
        email: response.data.user.email || "",
        mobile: response.data.user.mobile || "",
      });
      setImagePreview(response.data.user.profileImage || null);
    } catch (error) {
      console.error("Error loading profile:", error);
      applyFallbackUser(firebaseUser);
    } finally {
      setLoading(false);
    }
  }, [applyFallbackUser]);

  const loadOrdersSummary = useCallback(async (firebaseUser = auth?.currentUser) => {
    try {
      const token = await firebaseUser?.getIdToken();
      const response = await axios.get(`${API_URL}/orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setOrders(response.data.orders || []);
    } catch {
      setOrders([]);
    }
  }, []);

  useEffect(() => {
    if (!auth) {
      setIsAuthenticated(false);
      setLoading(false);
      return undefined;
    }
    const unsubscribe = onIdTokenChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setIsAuthenticated(true);
        setAuthUser(firebaseUser);
        const tokenResult = await firebaseUser.getIdTokenResult();
        if (tokenResult.claims.role === "admin") {
          navigate("/admin-dashboard");
          return;
        }
        await Promise.all([
          loadUserProfile(firebaseUser.uid, firebaseUser),
          loadOrdersSummary(firebaseUser),
        ]);
      } else {
        setIsAuthenticated(false);
        setAuthUser(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [loadOrdersSummary, loadUserProfile, navigate]);

  const openEditDialog = (event) => {
    event?.currentTarget?.blur();
    setEditError("");
    setEditDialogOpen(true);
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowedTypes = ["image/jpeg", "image/png", "image/jpg"];
    if (!allowedTypes.includes(file.type)) {
      const msg = "Please choose a valid JPEG or PNG image (WebP/SVG/GIF are not supported).";
      setEditError(msg);
      toast.error(msg);
      e.target.value = "";
      return;
    }

    setEditError("");
    const normalizedType = file.type === "image/png" ? "image/png" : "image/jpeg";
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = reader.result;
      setRawImageDataUrl({
        src: dataUrl,
        fileName: file.name,
        fileType: normalizedType,
        originalSize: file.size,
      });

      if (file.size > 2 * 1024 * 1024) {
        setCropSource({
          src: dataUrl,
          fileName: file.name,
          fileType: normalizedType,
          originalSize: file.size,
        });
        return;
      }

      setProfileImage(file);
      setImagePreview(dataUrl);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleCropComplete = (croppedFile, previewDataUrl) => {
    setProfileImage(croppedFile);
    setImagePreview(previewDataUrl);
    setCropSource(null);
    setEditError("");
    const sizeKb = Math.max(1, Math.round(croppedFile.size / 1024));
    toast.success(`Photo cropped & optimized (${sizeKb} KB).`);
  };

  const handleUpdateProfile = async () => {
    setEditError("");
    const trimmedName = formData.name.trim();
    const trimmedMobile = formData.mobile.trim();
    if (!trimmedName || trimmedName.length > 80) {
      const msg = "Please enter a valid name (1 to 80 characters).";
      setEditError(msg);
      toast.error(msg);
      return;
    }
    if (trimmedMobile && !/^\+?[0-9\s()-]{7,20}$/.test(trimmedMobile)) {
      const msg = "Please enter a valid phone number (7 to 20 digits, spaces, parentheses, or hyphens).";
      setEditError(msg);
      toast.error(msg);
      return;
    }

    setSavingProfile(true);
    try {
      const token = await auth?.currentUser?.getIdToken();
      const formDataToSend = new FormData();
      formDataToSend.append("name", trimmedName);
      if (trimmedMobile) {
        formDataToSend.append("mobile", trimmedMobile);
      }
      if (profileImage) {
        formDataToSend.append("profileImage", profileImage);
      }

      const response = await axios.put(`${API_URL}/users/profile`, formDataToSend, {
        headers: {
          "Content-Type": "multipart/form-data",
          Authorization: `Bearer ${token}`,
        },
        validateStatus: (status) => status >= 200 && status < 500,
      });

      if (response.status >= 200 && response.status < 300) {
        if (auth?.currentUser && typeof updateFirebaseProfile === "function") {
          await updateFirebaseProfile(auth.currentUser, { displayName: trimmedName }).catch(() => {});
        }
        localStorage.setItem("username", trimmedName);
        toast.success("Profile updated successfully!");
        setEditDialogOpen(false);
        await loadUserProfile(auth.currentUser.uid, auth.currentUser);
        return;
      }

      const errMsg = response.data?.message || "Invalid profile input (400 Bad Request).";
      setEditError(errMsg);
      toast.error(errMsg);
    } catch (error) {
      console.error("Error updating profile:", error);
      if (profileMissing && auth?.currentUser && typeof updateFirebaseProfile === "function") {
        await updateFirebaseProfile(auth.currentUser, { displayName: trimmedName }).catch(() => {});
        localStorage.setItem("username", trimmedName);
        setUser((prev) => ({ ...(prev || {}), name: trimmedName }));
      }
      const errMsg = profileMissing
        ? "Display name synced locally, but your backend could not save mobile/photo because Firestore profile users/{uid} does not exist yet."
        : error.response?.data?.message || "Failed to update profile.";
      setEditError(errMsg);
      toast.error(errMsg);
    } finally {
      setSavingProfile(false);
    }
  };

  if (!isAuthenticated && !loading) {
    return (
      <div className="page-shell">
        <div className="account-page">
          <div
            className="sx-card sx-card--pad"
            style={{ maxWidth: 560, margin: "48px auto", textAlign: "center", padding: "48px 28px" }}
          >
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: "50%",
                background: "#f5eee4",
                color: "#ff633e",
                display: "grid",
                placeItems: "center",
                margin: "0 auto 18px",
                fontSize: 28,
              }}
            >
              <FiUser />
            </div>
            <h1 style={{ fontFamily: "Manrope, sans-serif", fontSize: 28, fontWeight: 800, margin: "0 0 10px" }}>
              Welcome to ShopXpress
            </h1>
            <p style={{ color: "#6c635c", fontSize: 14, lineHeight: 1.6, margin: "0 0 24px" }}>
              Please log in to access your account details, manage your profile, and view order history.
            </p>
            <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
              <button
                type="button"
                className="sx-pill-btn sx-pill-btn--accent"
                onClick={() => navigate("/login")}
              >
                Login
              </button>
              <button
                type="button"
                className="sx-pill-btn sx-pill-btn--ghost"
                onClick={() => navigate("/products")}
              >
                Browse Products
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="page-shell" style={{ display: "grid", placeItems: "center", minHeight: "65vh" }}>
        <CircularProgress sx={{ color: "#ff633e" }} />
      </div>
    );
  }

  const activeOrderCount = orders.filter((o) =>
    ["pending", "processing", "shipped"].includes(o.status || "pending")
  ).length;
  const deliveredOrderCount = orders.filter((o) => o.status === "delivered").length;
  const providerId = authUser?.providerData?.[0]?.providerId || "password";
  const providerLabel = providerId === "password" ? "Email & Password" : providerId;

  return (
    <div className="page-shell">
      <section className="page-hero">
        <div className="page-hero__orb" aria-hidden="true" />
        <div className="page-hero__grid" aria-hidden="true" />
        <div className="page-hero__inner">
          <nav className="page-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <FiChevronRight aria-hidden="true" />
            <span aria-current="page">My Account</span>
          </nav>
          <div className="page-hero__row">
            <div>
              <span className="eyebrow eyebrow--dark">
                <span className="eyebrow-dot" /> ACCOUNT & PROFILE SETTINGS
              </span>
              <h1>
                My <em>Account</em>
              </h1>
              <p>Review your personal details, contact info, security metadata, and profile photo.</p>
            </div>
            <Link to="/orders" className="sx-pill-btn sx-pill-btn--ghost">
              View My Orders <FiArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <div className="account-page">
        <div className="sx-account-grid">
          {/* Left Identity Sidebar */}
          <section className="sx-card sx-card--pad" aria-label="Customer identity card">
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
              <Avatar
                src={imagePreview}
                sx={{
                  width: 108,
                  height: 108,
                  mb: 2,
                  bgcolor: "#211d1b",
                  color: "#ffbd59",
                  fontFamily: "Manrope, sans-serif",
                  fontSize: 38,
                  fontWeight: 800,
                }}
              >
                {user?.name?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || "U"}
              </Avatar>
              <h2 style={{ fontFamily: "Manrope, sans-serif", fontSize: 22, fontWeight: 800, margin: "0 0 6px" }}>
                {user?.name || "ShopXpress Member"}
              </h2>
              <p style={{ margin: "0 0 12px", fontSize: 13, color: "#77716c", wordBreak: "break-word" }}>
                {user?.email || "No email on file"}
              </p>
              <span className={authUser?.emailVerified ? "sx-status-chip sx-status-chip--delivered" : "sx-status-chip sx-status-chip--pending"}>
                {authUser?.emailVerified ? "Verified Account" : "Standard Customer"}
              </span>
              <button
                type="button"
                className="sx-pill-btn sx-pill-btn--accent"
                style={{ marginTop: 18, padding: "10px 22px", width: "100%" }}
                onClick={openEditDialog}
              >
                <FiEdit2 size={14} aria-hidden="true" /> Edit Profile
              </button>
            </div>

            <nav className="sx-quick-links" aria-label="Account shortcuts">
              <Link to="/orders" className="sx-quick-link">
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <FiPackage color="#ff633e" aria-hidden="true" /> My Orders
                </span>
                <span className="sx-quick-link__badge">{orders.length}</span>
              </Link>
              <Link to="/cart" className="sx-quick-link">
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <FiShoppingBag color="#ff633e" aria-hidden="true" /> Shopping Bag
                </span>
                <FiArrowRight aria-hidden="true" />
              </Link>
              <Link to="/support" className="sx-quick-link">
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <FiHeadphones color="#ff633e" aria-hidden="true" /> Customer Service
                </span>
                <FiArrowRight aria-hidden="true" />
              </Link>
              <Link to="/products" className="sx-quick-link">
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <FiUser color="#ff633e" aria-hidden="true" /> Continue Shopping
                </span>
                <FiArrowRight aria-hidden="true" />
              </Link>
            </nav>
          </section>

          {/* Right Account Details Panels */}
          <div style={{ display: "grid", gap: 20 }}>
            {profileMissing && (
              <div
                role="status"
                style={{
                  padding: "14px 18px",
                  borderRadius: 16,
                  background: "#fff4e2",
                  border: "1px solid rgba(183, 106, 0, 0.22)",
                  color: "#7a4800",
                  fontSize: 13,
                  lineHeight: 1.55,
                }}
              >
                <strong>Profile record notice:</strong> Your account is signed in with Firebase Authentication, but a
                Firestore <code>users/{authUser?.uid || "uid"}</code> profile document was not found (which causes{" "}
                <code>/api/users/profile</code> to return 404). Showing your Firebase Auth details below. Accounts
                created through <strong>Create account</strong> on{" "}
                <Link to="/login" style={{ textDecoration: "underline", fontWeight: 700 }}>
                  Sign In / Sign Up
                </Link>{" "}
                automatically create a Firestore profile document.
              </div>
            )}

            <section className="sx-card sx-card--pad" aria-label="Personal and contact details">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 18 }}>
                <div>
                  <h2 style={{ fontFamily: "Manrope, sans-serif", fontSize: 20, fontWeight: 800, margin: "0 0 4px" }}>
                    Personal & Contact Details
                  </h2>
                  <p style={{ margin: 0, fontSize: 13, color: "#77716c" }}>
                    Used to personalize your orders and delivery notifications.
                  </p>
                </div>
                <button
                  type="button"
                  className="sx-pill-btn sx-pill-btn--ghost"
                  style={{ padding: "8px 16px", fontSize: 12 }}
                  onClick={openEditDialog}
                >
                  <FiEdit2 size={13} aria-hidden="true" /> Update Info
                </button>
              </div>

              <div className="sx-detail-grid">
                <div className="sx-detail-item">
                  <div className="sx-detail-item__label">
                    <FiUser color="#ff633e" aria-hidden="true" /> Full Name
                  </div>
                  <div className="sx-detail-item__value">{user?.name || "Not provided"}</div>
                </div>
                <div className="sx-detail-item">
                  <div className="sx-detail-item__label">
                    <FiMail color="#ff633e" aria-hidden="true" /> Email Address
                  </div>
                  <div className="sx-detail-item__value">{user?.email || "Not provided"}</div>
                </div>
                <div className="sx-detail-item">
                  <div className="sx-detail-item__label">
                    <FiPhone color="#ff633e" aria-hidden="true" /> Mobile Number
                  </div>
                  <div className="sx-detail-item__value">{user?.mobile || "Not added yet"}</div>
                </div>
                <div className="sx-detail-item">
                  <div className="sx-detail-item__label">
                    <FiCheckCircle color="#ff633e" aria-hidden="true" /> Account Role
                  </div>
                  <div className="sx-detail-item__value" style={{ textTransform: "capitalize" }}>
                    {user?.role || "Customer"}
                  </div>
                </div>
              </div>
            </section>

            <section className="sx-card sx-card--pad" aria-label="Account security and activity">
              <h2 style={{ fontFamily: "Manrope, sans-serif", fontSize: 20, fontWeight: 800, margin: "0 0 4px" }}>
                Account Security & Session Info
              </h2>
              <p style={{ margin: "0 0 18px", fontSize: 13, color: "#77716c" }}>
                Authentication status synced with your ShopXpress login session.
              </p>

              <div className="sx-detail-grid">
                <div className="sx-detail-item">
                  <div className="sx-detail-item__label">
                    <FiShield color="#ff633e" aria-hidden="true" /> Email Verification
                  </div>
                  <div className="sx-detail-item__value">
                    {authUser?.emailVerified ? "Verified" : "Pending Verification"}
                  </div>
                </div>
                <div className="sx-detail-item">
                  <div className="sx-detail-item__label">
                    <FiKey color="#ff633e" aria-hidden="true" /> Sign-in Method
                  </div>
                  <div className="sx-detail-item__value">{providerLabel}</div>
                </div>
                <div className="sx-detail-item">
                  <div className="sx-detail-item__label">
                    <FiCalendar color="#ff633e" aria-hidden="true" /> Member Since
                  </div>
                  <div className="sx-detail-item__value">
                    {formatTimestamp(user?.createdAt || authUser?.metadata?.creationTime)}
                  </div>
                </div>
                <div className="sx-detail-item">
                  <div className="sx-detail-item__label">
                    <FiUser color="#ff633e" aria-hidden="true" /> Account UID
                  </div>
                  <div className="sx-detail-item__value" style={{ fontSize: 12, fontFamily: "monospace" }}>
                    {user?.uid || authUser?.uid || "N/A"}
                  </div>
                </div>
              </div>
            </section>

            <section className="sx-card sx-card--pad" aria-label="Orders snapshot">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
                <div>
                  <h2 style={{ fontFamily: "Manrope, sans-serif", fontSize: 20, fontWeight: 800, margin: "0 0 4px" }}>
                    Orders Snapshot
                  </h2>
                  <p style={{ margin: 0, fontSize: 13, color: "#77716c" }}>
                    Visit the dedicated My Orders page to track deliveries or cancel active orders.
                  </p>
                </div>
                <Link to="/orders" className="sx-pill-btn sx-pill-btn--accent" style={{ padding: "9px 18px", fontSize: 13 }}>
                  Go to My Orders <FiArrowRight aria-hidden="true" />
                </Link>
              </div>
              <div className="sx-kpi-grid">
                <div className="sx-kpi-card">
                  <span>Total Orders</span>
                  <strong>{orders.length}</strong>
                </div>
                <div className="sx-kpi-card">
                  <span>Active</span>
                  <strong>{activeOrderCount}</strong>
                </div>
                <div className="sx-kpi-card">
                  <span>Delivered</span>
                  <strong>{deliveredOrderCount}</strong>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* Edit Profile Dialog */}
      <Dialog
        open={editDialogOpen}
        onClose={() => setEditDialogOpen(false)}
        disableRestoreFocus
        maxWidth="sm"
        fullWidth
        PaperProps={{ className: "sx-dialog-paper" }}
      >
        <DialogTitle sx={{ fontFamily: "'Manrope', sans-serif", fontWeight: 800 }}>
          Edit Account Profile
        </DialogTitle>
        <DialogContent>
          <div style={{ marginTop: 8 }}>
            {editError && (
              <Alert severity="error" sx={{ mb: 1.5, borderRadius: "12px" }}>
                {editError}
              </Alert>
            )}
            {profileMissing && (
              <div
                role="status"
                style={{
                  marginBottom: 14,
                  padding: "10px 12px",
                  borderRadius: 12,
                  background: "#fff4e2",
                  color: "#7a4800",
                  fontSize: 12,
                  lineHeight: 1.5,
                }}
              >
                No Firestore <code>users/{authUser?.uid || "uid"}</code> record was found yet. Saving mobile number or
                profile photo requires your backend to initialize or upsert that document in Firestore.
              </div>
            )}
            <input
              accept="image/jpeg,image/png"
              style={{ display: "none" }}
              id="profile-image-upload"
              type="file"
              onChange={handleImageChange}
            />
            <label htmlFor="profile-image-upload">
              <Button
                variant="outlined"
                component="span"
                fullWidth
                sx={{
                  borderRadius: "99px",
                  textTransform: "none",
                  fontWeight: 700,
                  borderColor: "rgba(33,29,27,0.25)",
                  color: "#211d1b",
                }}
              >
                Upload Profile Image
              </Button>
            </label>
            {imagePreview && (
              <div style={{ marginTop: 16, textAlign: "center" }}>
                <Avatar src={imagePreview} sx={{ width: 96, height: 96, mx: "auto" }} />
                {rawImageDataUrl && (
                  <button
                    type="button"
                    className="sx-pill-btn sx-pill-btn--ghost"
                    style={{ marginTop: 10, padding: "6px 14px", fontSize: 12 }}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setCropSource(rawImageDataUrl);
                    }}
                  >
                    <FiCrop size={13} aria-hidden="true" /> Crop Photo
                  </button>
                )}
              </div>
            )}
            <TextField
              fullWidth
              label="Full Name"
              margin="normal"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
            <TextField
              fullWidth
              label="Email"
              margin="normal"
              value={formData.email}
              disabled
            />
            <TextField
              fullWidth
              label="Mobile Number"
              margin="normal"
              value={formData.mobile}
              onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
              placeholder="+91 1234567890"
            />
            <Typography variant="caption" color="text.secondary">
              Profile images accept JPEG or PNG up to 2 MB. Larger photos can be cropped to fit under 2 MB.
            </Typography>
          </div>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <button
            type="button"
            className="sx-pill-btn sx-pill-btn--ghost"
            onClick={() => setEditDialogOpen(false)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="sx-pill-btn sx-pill-btn--accent"
            disabled={savingProfile}
            onClick={handleUpdateProfile}
          >
            {savingProfile ? "Saving..." : "Save Changes"}
          </button>
        </DialogActions>
      </Dialog>

      <ImageCropDialog
        open={Boolean(cropSource)}
        imageSrc={cropSource?.src}
        fileName={cropSource?.fileName}
        fileType={cropSource?.fileType}
        originalSize={cropSource?.originalSize || 0}
        onClose={() => setCropSource(null)}
        onCropComplete={handleCropComplete}
      />
    </div>
  );
};

export default UserDashboard;
