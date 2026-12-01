import React, { useState } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";
import axios from "axios";
import { TextField, Button, CircularProgress } from "@mui/material";
import { FiArrowLeft, FiArrowUpRight } from "react-icons/fi";
import { ToastContainer, toast } from "react-toastify";
import BrandLogo from "./BrandLogo";
import "../styles/auth.css";
import "react-toastify/dist/ReactToastify.css";

const API_URL = (process.env.REACT_APP_API_URL || "https://shopxpress-backend.onrender.com/api").replace(/\/$/, "");

const AuthForm = ({ onLogin }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignup, setIsSignup] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleAuth = async (event) => {
    event.preventDefault();
    setIsLoading(true);
    try {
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
      else if (code === "auth/weak-password") message = "Password should be at least 6 characters.";
      else if (code === "auth/too-many-requests") message = "Too many attempts. Please wait before trying again.";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <ToastContainer position="top-right" />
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
            {isSignup && <TextField fullWidth label="Full name" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />}
            <TextField fullWidth label="Email address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            <TextField fullWidth label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete={isSignup ? "new-password" : "current-password"} />
            <Button type="submit" fullWidth disabled={isLoading || (isSignup && !name.trim()) || !email.trim() || !password} className="auth-submit">
              {isLoading ? <CircularProgress size={22} color="inherit" /> : isSignup ? "Create account" : "Sign in"} <FiArrowUpRight />
            </Button>
          </form>
          <div className="auth-divider">YOUR SHOPXPRESS ACCOUNT</div>
          <button className="auth-switch" type="button" onClick={() => setIsSignup((value) => !value)}>
            {isSignup ? "Already have an account? Sign in" : "New to ShopXpress? Create an account"}
          </button>
        </div>
      </section>
    </div>
  );
};
export default AuthForm;
