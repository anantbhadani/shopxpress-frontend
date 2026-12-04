import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";
import { Alert, Button, CircularProgress, TextField } from "@mui/material";
import { FiArrowLeft, FiArrowUpRight, FiShield } from "react-icons/fi";
import { toast } from "react-toastify";
import BrandLogo from "../components/BrandLogo";
import { API_URL } from "../config/env";
import "../styles/auth.css";

const AdminLogin = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      if (!auth) {
        throw new Error("Authentication service is not configured.");
      }
      const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const user = userCredential.user;
      const token = await user.getIdToken(true);

      const response = await axios.post(
        `${API_URL}/users/login`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.data.users.role === "admin") {
        localStorage.setItem("isAuthenticated", "true");
        localStorage.setItem("userId", response.data.users.uid);
        localStorage.setItem("email", response.data.users.email);
        localStorage.setItem("userRole", "admin");
        localStorage.setItem("username", response.data.users.name);

        toast.success("Admin login successful!", { position: "top-right" });
        setTimeout(() => {
          navigate("/admin-dashboard");
        }, 1000);
      } else {
        await auth.signOut();
        setError("Access denied. Admin credentials required.");
        toast.error("You do not have admin privileges.", { position: "top-right" });
      }
    } catch (error) {
      console.error("Admin login error:", error);
      const code = error.code;
      let errorMessage =
        error.response?.data?.message || error.message || "Invalid email or password.";
      if (["auth/invalid-credential", "auth/user-not-found", "auth/wrong-password"].includes(code)) {
        errorMessage = "Invalid admin email or password.";
      } else if (code === "auth/too-many-requests") {
        errorMessage = "Too many attempts. Please wait before trying again.";
      }
      setError(errorMessage);
      toast.error(errorMessage, { position: "top-right" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-panel">
        <aside className="auth-story">
          <Link to="/">
            <BrandLogo light />
          </Link>
          <div className="auth-story-copy">
            <span>ADMINISTRATION</span>
            <h1>
              Storefront<br />
              <em>control.</em>
            </h1>
            <p>
              Manage products, stock availability, and customer orders using verified administrator claims.
            </p>
          </div>
          <div className="auth-story-foot">VERIFIED ACCESS ONLY &nbsp; ✳</div>
        </aside>

        <div className="auth-form-wrap">
          <Link to="/" className="auth-forgot">
            <FiArrowLeft /> Back to storefront
          </Link>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, color: "#ff633e", fontSize: 12, fontWeight: 800, marginBottom: 8 }}>
            <FiShield aria-hidden="true" /> SHOPXPRESS ADMIN CONSOLE
          </div>
          <h2>Admin Login</h2>
          <p>Enter your administrator credentials to access the dashboard.</p>

          {error && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: "12px" }}>
              {error}
            </Alert>
          )}

          <form onSubmit={handleLogin}>
            <TextField
              fullWidth
              label="Admin Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={isLoading}
              autoComplete="email"
            />
            <TextField
              fullWidth
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={isLoading}
              autoComplete="current-password"
            />
            <Button
              type="submit"
              fullWidth
              disabled={isLoading || !email || !password}
              className="auth-submit"
            >
              {isLoading ? (
                <CircularProgress size={22} color="inherit" />
              ) : (
                <>
                  Login as Admin <FiArrowUpRight />
                </>
              )}
            </Button>
          </form>

          <div className="auth-divider">CUSTOMER PORTAL</div>
          <Link to="/login" className="auth-switch">
            Back to User Login
          </Link>
        </div>
      </section>
    </div>
  );
};

export default AdminLogin;
