import React, { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { CircularProgress, Box } from "@mui/material";
import { onIdTokenChanged } from "firebase/auth";
import { auth } from "../firebase";

const ProtectedAdminRoute = ({ children }) => {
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
        setStatus(tokenResult.claims.role === "admin" ? "allowed" : "denied");
      } catch (error) {
        console.error("Unable to verify administrator claim:", error.message);
        setStatus("denied");
      }
    });
    return unsubscribe;
  }, []);

  if (status === "checking") {
    return <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh"><CircularProgress /></Box>;
  }
  if (status !== "allowed") {
    return <Navigate to="/admin-login" replace />;
  }
  return children;
};

export default ProtectedAdminRoute;
