import React, { createContext, useEffect, useMemo, useState } from "react";
import { onIdTokenChanged, signOut } from "firebase/auth";
import { auth } from "../firebase";
import useStore from "../store/useStore";

export const AuthContext = createContext({
  user: null,
  userId: null,
  userEmail: null,
  userRole: null,
  isAuthenticated: false,
  isAdmin: false,
  authLoading: true,
  login: () => {},
  logout: async () => {},
});

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    if (!auth) {
      setUser(null);
      setUserRole(null);
      setAuthLoading(false);
      return undefined;
    }

    const unsubscribe = onIdTokenChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setUserRole(null);
        localStorage.removeItem("isAuthenticated");
        localStorage.removeItem("userId");
        localStorage.removeItem("email");
        localStorage.removeItem("username");
        localStorage.removeItem("userRole");
        localStorage.removeItem("authToken");
        useStore.getState().resetCart();
        setAuthLoading(false);
        return;
      }

      try {
        const tokenResult = await firebaseUser.getIdTokenResult();
        const role = tokenResult.claims.role === "admin" ? "admin" : "user";
        setUser(firebaseUser);
        setUserRole(role);
        localStorage.setItem("isAuthenticated", "true");
        localStorage.setItem("userId", firebaseUser.uid);
        localStorage.setItem("email", firebaseUser.email || "");
        localStorage.setItem("username", firebaseUser.displayName || "");
        // Cached for presentation only; authorization uses verified Firebase claims.
        localStorage.setItem("userRole", role);
      } catch (error) {
        console.error("Unable to resolve Firebase identity:", error.message);
        setUser(firebaseUser);
        setUserRole(null);
      } finally {
        setAuthLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  const login = () => {
    // Firebase's auth-state listener is the source of truth.
  };

  const logout = async () => {
    if (!auth) return;
    await signOut(auth);
  };

  const value = useMemo(() => ({
    user,
    userId: user?.uid || null,
    userEmail: user?.email || null,
    userRole,
    isAuthenticated: !!user,
    isAdmin: userRole === "admin",
    authLoading,
    login,
    logout,
  }), [user, userRole, authLoading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
