import React, { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { CircularProgress, Box } from "@mui/material";
import { onIdTokenChanged } from "firebase/auth";
import { auth } from "../firebase";

const ProtectedUserRoute = ({ children }) => {
  const location = useLocation();
  const [status, setStatus] = useState("checking");

  useEffect(() => {
    if (!auth) {
      setStatus("denied");
      return undefined;
    }
    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      if (!user) {
        setStatus("denied");
        return;
      }
      try {
        const tokenResult = await user.getIdTokenResult();
        setStatus(tokenResult.claims.role === "admin" ? "admin" : "allowed");
      } catch (error) {
        console.error("Unable to verify user identity:", error.message);
        setStatus("denied");
      }
    });
    return unsubscribe;
  }, []);

  if (status === "checking") {
    return <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh"><CircularProgress /></Box>;
  }
  if (status === "denied") {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  if (status === "admin") {
    return <Navigate to="/admin-dashboard" replace />;
  }
  return children;
};

export default ProtectedUserRoute;
