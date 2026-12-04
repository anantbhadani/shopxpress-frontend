import React, { useState } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";
import axios from "axios";
import { TextField, Button, CircularProgress, Alert } from "@mui/material";
import { FiArrowLeft, FiArrowUpRight } from "react-icons/fi";
import { toast } from "react-toastify";
import BrandLogo from "./BrandLogo";
import { API_URL } from "../config/env";
import "../styles/auth.css";

const AuthForm = ({ onLogin }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignup, setIsSignup] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  const handleAuth = async (event) => {
    event.preventDefault();
    setAuthError("");
    setIsLoading(true);
    try {
      if (!auth) {
        throw new Error("Authentication service is not configured.");
      }
      if (isSignup) {
        await axios.post(API_URL + "/users/signup", { name: name.trim(), email: email.trim(), password });
      }
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const token = await credential.user.getIdToken(true);
      const response = await axios.post(API_URL + "/users/login", {}, { headers: { Authorization: "Bearer " + token } });
      const account = response.data.users;
      const role = account.role === "admin" ? "admin" : "user";
      localStorage.setItem("userId", account.uid);
      localStorage.setItem("email", account.email || credential.user.email || "");
      localStorage.setItem("username", account.name || credential.user.displayName || "");
      localStorage.setItem("userRole", role);
      localStorage.setItem("isAuthenticated", "true");
      toast.success(response.data.message || "Welcome to ShopXpress!");
      if (onLogin) onLogin();
      const requestedPath = location.state?.from;
      navigate(role === "admin" ? "/admin-dashboard" : (requestedPath || "/"), { replace: true });
    } catch (error) {
      console.error("Authentication failed:", error);
      const code = error.code;
      let message = error.response?.data?.message || "Unable to sign in. Please try again.";
      if (["auth/invalid-credential", "auth/user-not-found", "auth/wrong-password"].includes(code)) message = "Invalid email or password.";
      else if (code === "auth/email-already-in-use") message = "This email is already registered. Please sign in.";
      else if (code === "auth/weak-password") message = "Password should be at least 8 characters.";
      else if (code === "auth/too-many-requests") message = "Too many attempts. Please wait before trying again.";
      else if (isSignup && error.response?.status === 500) {
        message = "Unable to create account. If this email is already registered, switch to Sign in, or check backend logs.";
      }
      setAuthError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-panel">
        <aside className="auth-story">
          <Link to="/"><BrandLogo light /></Link>
          <div className="auth-story-copy">
            <span>GOOD FINDS START HERE</span>
            <h1>A brighter way<br />to <em>shop.</em></h1>
            <p>Your favourites, your orders and a smoother shopping experience — all in one happy place.</p>
          </div>
          <div className="auth-story-foot">SHOP SMART. LIVE BRIGHT. &nbsp; ✳</div>
        </aside>
        <div className="auth-form-wrap">
          <Link to="/" className="auth-forgot"><FiArrowLeft /> Back to storefront</Link>
          <h2>{isSignup ? "Create your account" : "Welcome back"}</h2>
          <p>{isSignup ? "A few details and you’re ready to discover." : "Sign in to pick up right where you left off."}</p>
          <form onSubmit={handleAuth}>
            {authError && <Alert severity="error" sx={{ mb: 1.5, borderRadius: "12px" }}>{authError}</Alert>}
            {isSignup && <TextField fullWidth label="Full name" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />}
            <TextField fullWidth label="Email address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            <TextField
              fullWidth
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              helperText={isSignup ? "Minimum 8 characters required for new accounts." : ""}
              autoComplete={isSignup ? "new-password" : "current-password"}
            />
            <Button type="submit" fullWidth disabled={isLoading || (isSignup && !name.trim()) || !email.trim() || !password} className="auth-submit">
              {isLoading ? <CircularProgress size={22} color="inherit" /> : isSignup ? "Create account" : "Sign in"} <FiArrowUpRight />
            </Button>
          </form>
          <div className="auth-divider">YOUR SHOPXPRESS ACCOUNT</div>
          <button
            className="auth-switch"
            type="button"
            onClick={() => {
              setIsSignup((value) => !value);
              setAuthError("");
            }}
          >
            {isSignup ? "Already have an account? Sign in" : "New to ShopXpress? Create an account"}
          </button>
          <Link to="/admin-login" className="auth-forgot" style={{ marginTop: 6 }}>
            Administrator? Sign in to Admin Console →
          </Link>
        </div>
      </section>
    </div>
  );
};
export default AuthForm;
