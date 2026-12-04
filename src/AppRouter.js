import React, { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import Loader from "./components/Loader";
import NotFoundPage from "./NotFoundPage";
import ProtectedAdminRoute from "./components/ProtectedAdminRoute";
import ProtectedUserRoute from "./components/ProtectedUserRoute";

const Home = lazy(() => import("./pages/Home"));
const Products = lazy(() => import("./components/ProductCard"));
const Cart = lazy(() => import("./pages/Cart"));
const AuthForm = lazy(() => import("./components/AuthForm"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const AdminPage = lazy(() => import("./pages/AdminPage"));
const UserDashboard = lazy(() => import("./pages/UserDashboard"));
const Orders = lazy(() => import("./pages/Orders"));
const Support = lazy(() => import("./pages/Support"));
const Checkout = lazy(() => import("./pages/Checkout"));
const OrderDetail = lazy(() => import("./pages/OrderDetail"));

const AppRouter = ({ authLoading, user, role }) => {
  if (authLoading) return <Loader />;
  return (
    <Suspense fallback={<Loader />}>
      <Routes>
        <Route path="/" element={<Home user={user} role={role} />} />
        <Route path="/products" element={<Products />} />
        <Route path="/login" element={<AuthForm />} />
        <Route path="/admin-login" element={<AdminLogin />} />
        <Route path="/cart" element={<ProtectedUserRoute><Cart /></ProtectedUserRoute>} />
        <Route path="/checkout" element={<ProtectedUserRoute><Checkout /></ProtectedUserRoute>} />
        <Route path="/user-dashboard" element={<ProtectedUserRoute><UserDashboard /></ProtectedUserRoute>} />
        <Route path="/account" element={<ProtectedUserRoute><UserDashboard /></ProtectedUserRoute>} />
        <Route path="/dashboard" element={<Navigate to="/user-dashboard" replace />} />
        <Route path="/orders" element={<ProtectedUserRoute><Orders /></ProtectedUserRoute>} />
        <Route path="/orders/:orderId" element={<ProtectedUserRoute><OrderDetail /></ProtectedUserRoute>} />
        <Route path="/support" element={<ProtectedUserRoute><Support /></ProtectedUserRoute>} />
        <Route path="/admin-dashboard" element={<ProtectedAdminRoute><AdminPage /></ProtectedAdminRoute>} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
};
export default AppRouter;
