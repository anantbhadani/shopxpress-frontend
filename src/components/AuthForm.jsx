import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";
import axios from "axios";
import { TextField, Button, Typography, Card, CardContent, CircularProgress } from "@mui/material";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

const API_URL = (process.env.REACT_APP_API_URL || "https://shopxpress-backend.onrender.com/api").replace(/\/$/, "");

const AuthForm = ({ onLogin }) => {
  const navigate = useNavigate();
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
        // The backend creates the Firebase account. Do not create it a second time in the browser.
        await axios.post(`${API_URL}/users/signup`, {
          name: name.trim(),
          email: email.trim(),
          password,
        });
        toast.success("Account created. Signing you in...");
      }

      // Firebase Authentication is the identity provider; the backend only verifies its ID token.
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const token = await credential.user.getIdToken(true);
      const response = await axios.post(
        `${API_URL}/users/login`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const account = response.data.users;
      const role = account.role === "admin" ? "admin" : "user";
      localStorage.setItem("userId", account.uid);
      localStorage.setItem("email", account.email || credential.user.email || "");
      localStorage.setItem("username", account.name || credential.user.displayName || "");
      localStorage.setItem("userRole", role); // Display cache only; server authorization uses custom claims.
      localStorage.setItem("isAuthenticated", "true");

      toast.success(response.data.message || "Login successful!");
      if (onLogin) onLogin();
      navigate(role === "admin" ? "/admin-dashboard" : "/", { replace: true });
      setName("");
      setEmail("");
      setPassword("");
    } catch (error) {
      console.error("Authentication failed:", error);
      const code = error.code;
      let message = error.response?.data?.message || "Unable to sign in. Please try again.";
      if (code === "auth/invalid-credential" || code === "auth/user-not-found" || code === "auth/wrong-password") {
        message = "Invalid email or password.";
      } else if (code === "auth/email-already-in-use") {
        message = "This email is already registered. Please log in.";
      } else if (code === "auth/weak-password") {
        message = "Password should be at least 6 characters.";
      } else if (code === "auth/too-many-requests") {
        message = "Too many attempts. Please wait before trying again.";
      }
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", backgroundColor: "#f4f4f4" }}>
      <ToastContainer />
      <Card style={{ width: 350, padding: 20, textAlign: "center" }}>
        <CardContent>
          <Typography variant="h5">{isSignup ? "Create an Account" : "Welcome to ShopXpress"}</Typography>
          <form onSubmit={handleAuth}>
            {isSignup && (
              <TextField fullWidth label="Full Name" margin="normal" value={name} onChange={(e) => setName(e.target.value)} required />
            )}
            <TextField fullWidth label="Email" type="email" margin="normal" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <TextField fullWidth label="Password" type="password" margin="normal" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <Button type="submit" fullWidth disabled={isLoading || (isSignup && !name.trim()) || !email.trim() || !password} style={{ backgroundColor: "#d4c618", color: "#fff", marginTop: 15 }}>
              {isLoading ? <CircularProgress size={24} color="inherit" /> : isSignup ? "Sign Up" : "Login"}
            </Button>
          </form>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10 }}>
            <Typography variant="body2" style={{ cursor: "pointer" }}>Forgot Password?</Typography>
            <Typography variant="body2" style={{ cursor: "pointer" }} onClick={() => setIsSignup((value) => !value)}>
              {isSignup ? "Already have an account? Login" : "Create an Account"}
            </Typography>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AuthForm;
