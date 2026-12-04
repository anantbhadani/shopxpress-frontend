import React, { useEffect, useState } from "react";
import { BrowserRouter as Router, Link, useLocation } from "react-router-dom";
import { FiArrowUpRight, FiMenu, FiShoppingBag, FiUser, FiX } from "react-icons/fi";
import axios from "axios";
import { onIdTokenChanged } from "firebase/auth";
import { ToastContainer } from "react-toastify";
import { auth, firebaseInitError } from "./firebase";
import "react-toastify/dist/ReactToastify.css";
import "./styles/app.css";
import "./styles/pullToRefresh.css";
import useStore from "./store/useStore";
import AppRouter from "./AppRouter";
import ErrorBoundary from "./components/ErrorBoundary";
import BrandLogo from "./components/BrandLogo";

const SiteHeader = ({ user, role, cartCount, onLogout }) => {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [location.pathname]);
  if (location.pathname.startsWith("/admin")) return null;
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Link to="/" className="site-brand" aria-label="ShopXpress home"><BrandLogo /></Link>
        <button className="mobile-menu-toggle" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? "Close navigation" : "Open navigation"}>
          {menuOpen ? <FiX /> : <FiMenu />}
        </button>
        <nav className={"site-nav" + (menuOpen ? " site-nav--open" : "")} aria-label="Main navigation">
          <Link to="/" className={location.pathname === "/" ? "is-active" : ""}>Home</Link>
          <Link to="/products" className={location.pathname === "/products" ? "is-active" : ""}>Shop all</Link>
          {user && role !== "admin" && (
            <>
              <Link to="/orders" className={location.pathname.startsWith("/orders") ? "is-active" : ""}>
                My orders
              </Link>
              <Link to="/support" className={location.pathname === "/support" ? "is-active" : ""}>
                Support
              </Link>
            </>
          )}
          <div className="site-nav__actions">
            {user && role !== "admin" ? (
              <>
                <Link
                  to="/cart"
                  className={"header-cart" + (location.pathname === "/cart" ? " is-active" : "")}
                  aria-label={"Shopping bag, " + cartCount + " items"}
                >
                  <FiShoppingBag /><span>Bag</span>{cartCount > 0 && <b>{cartCount}</b>}
                </Link>
                <Link
                  to="/user-dashboard"
                  className={
                    "header-account" +
                    (location.pathname === "/user-dashboard" || location.pathname === "/account" ? " is-active" : "")
                  }
                >
                  <FiUser /> Account
                </Link>
                <button className="header-login header-login--quiet" onClick={onLogout}>Sign out</button>
              </>
            ) : (
              <Link to={role === "admin" ? "/admin-dashboard" : "/login"} className="header-login">
                {role === "admin" ? "Admin panel" : "Sign in"} <FiArrowUpRight />
              </Link>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
};

function App() {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const cart = useStore((state) => state.cart);
  useEffect(() => {
    if (!auth) {
      setAuthLoading(false);
      return undefined;
    }

    const unsubscribe = onIdTokenChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const values = await Promise.all([firebaseUser.getIdToken(), firebaseUser.getIdTokenResult()]);
          axios.defaults.headers.common.Authorization = "Bearer " + values[0];
          setUser(firebaseUser);
          setRole(values[1].claims.role === "admin" ? "admin" : "user");
        } catch (error) {
          console.error("Unable to refresh session:", error.message);
          setUser(firebaseUser);
          setRole(null);
        }
      } else {
        delete axios.defaults.headers.common.Authorization;
        useStore.getState().resetCart();
        setUser(null);
        setRole(null);
      }
      setAuthLoading(false);
    });
    return unsubscribe;
  }, []);
  const handleLogout = async () => {
    if (!auth) return;
    try { await auth.signOut(); } catch (error) { console.error("Sign out failed:", error); }
  };
  if (firebaseInitError) {
    return (
      <div className="app-shell">
        <main className="app-main" style={{ padding: "48px 24px", maxWidth: "680px", margin: "0 auto" }}>
          <div role="alert" style={{ background: "#fff", border: "1px solid #f5c2c7", borderRadius: "16px", padding: "32px", boxShadow: "0 10px 30px rgba(0,0,0,0.06)" }}>
            <h1 style={{ marginTop: 0, fontSize: "1.5rem" }}>ShopXpress configuration error</h1>
            <p style={{ lineHeight: 1.6 }}>{firebaseInitError.message}</p>
            <p style={{ marginBottom: 0, color: "#5f5751", fontSize: "0.95rem" }}>
              See <code>.env.example</code> and <code>ENV_SETUP.md</code> for required <code>VITE_FIREBASE_*</code> and <code>VITE_API_URL</code> settings.
            </p>
          </div>
        </main>
      </div>
    );
  }
  return (
    <Router basename={import.meta.env.BASE_URL}>
      <div className="app-shell">
        <ToastContainer position="top-right" autoClose={3500} />
        <SiteHeader user={user} role={role} cartCount={cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)} onLogout={handleLogout} />
        <main className="app-main"><ErrorBoundary><AppRouter authLoading={authLoading} user={user} role={role} /></ErrorBoundary></main>
        <footer className="site-footer">
          <div className="site-footer__inner">
            <Link to="/" className="site-footer__brand"><BrandLogo light /></Link>
            <p>Good finds. Great prices. Delivered with a little extra joy.</p>
            <span>© {new Date().getFullYear()} ShopXpress</span>
          </div>
        </footer>
      </div>
    </Router>
  );
}
export default App;
