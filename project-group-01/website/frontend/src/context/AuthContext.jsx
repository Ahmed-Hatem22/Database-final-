import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [cart, setCart] = useState({ items: [], totalItems: 0, subtotalAmount: 0 });
  const [loading, setLoading] = useState(true);

  const refreshCart = useCallback(async (currentUser) => {
    const targetUser = currentUser ?? user;
    if (!targetUser || targetUser.role !== 'CUSTOMER') {
      setCart({ items: [], totalItems: 0, subtotalAmount: 0 });
      return;
    }
    try {
      const res = await apiRequest('/cart');
      setCart(res.data);
    } catch {
      setCart({ items: [], totalItems: 0, subtotalAmount: 0 });
    }
  }, [user]);

  const loadSession = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await apiRequest('/auth/me');
      setUser(res.data);
      await refreshCart(res.data);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshCart]);

  useEffect(() => {
    loadSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function login(email, password) {
    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(res.data.token);
    setUser(res.data.user);
    await refreshCart(res.data.user);
    return res.data.user;
  }

  async function register(formData) {
    const res = await apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(formData),
    });
    setStoredToken(res.data.token);
    setUser(res.data.user);
    await refreshCart(res.data.user);
    return res.data.user;
  }

  async function logout() {
    try {
      if (getStoredToken()) {
        await apiRequest('/auth/logout', { method: 'POST' });
      }
    } catch {
      // Ignore network errors on logout
    }
    setStoredToken(null);
    setUser(null);
    setCart({ items: [], totalItems: 0, subtotalAmount: 0 });
  }

  async function updateProfile(profileData) {
    const res = await apiRequest('/auth/me', {
      method: 'PUT',
      body: JSON.stringify(profileData),
    });
    setUser(res.data);
    return res.data;
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        cart,
        setCart,
        loading,
        login,
        register,
        logout,
        updateProfile,
        refreshCart,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
