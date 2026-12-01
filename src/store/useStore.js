import { create } from "zustand";
import axios from "axios";
import { auth } from "../firebase";

const API_URL = (process.env.REACT_APP_API_URL || "https://shopxpress-backend.onrender.com/api").replace(/\/$/, "");

const readStoredCart = () => {
  try {
    const value = JSON.parse(localStorage.getItem("cart") || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
};

const getAuthConfig = async () => {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Please sign in to manage your cart.");
  }
  const token = await user.getIdToken();
  return { headers: { Authorization: `Bearer ${token}` } };
};

const saveCart = (items, set) => {
  const safeItems = Array.isArray(items) ? items : [];
  localStorage.setItem("cart", JSON.stringify(safeItems));
  set({ cart: safeItems, error: null });
};

const reportError = (error, set) => {
  const message = error.response?.data?.message || error.message || "Cart request failed.";
  set({ error: message });
};

const useStore = create((set) => ({
  cart: readStoredCart(),
  isLoading: false,
  error: null,

  fetchCart: async () => {
    set({ isLoading: true, error: null });
    try {
      const config = await getAuthConfig();
      const response = await axios.get(`${API_URL}/cart`, config);
      saveCart(response.data.items, set);
      return response.data.items || [];
    } catch (error) {
      reportError(error, set);
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  addToCart: async (productId) => {
    set({ isLoading: true, error: null });
    try {
      const config = await getAuthConfig();
      const response = await axios.post(`${API_URL}/cart/add`, { productId }, config);
      saveCart(response.data.items, set);
      return response.data.items || [];
    } catch (error) {
      reportError(error, set);
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  decrementCartItem: async (productId) => {
    set({ isLoading: true, error: null });
    try {
      const config = await getAuthConfig();
      const response = await axios.post(`${API_URL}/cart/decrement`, { productId }, config);
      saveCart(response.data.items, set);
      return response.data.items || [];
    } catch (error) {
      reportError(error, set);
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  removeFromCart: async (productId) => {
    set({ isLoading: true, error: null });
    try {
      const config = await getAuthConfig();
      const response = await axios.post(`${API_URL}/cart/remove`, { productId }, config);
      saveCart(response.data.items, set);
      return response.data.items || [];
    } catch (error) {
      reportError(error, set);
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  clearCart: async () => {
    set({ isLoading: true, error: null });
    try {
      const config = await getAuthConfig();
      const response = await axios.post(`${API_URL}/cart/clear`, {}, config);
      saveCart(response.data.items, set);
      return response.data.items || [];
    } catch (error) {
      reportError(error, set);
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  resetCart: () => {
    localStorage.removeItem("cart");
    set({ cart: [], error: null, isLoading: false });
  },
}));

export default useStore;
