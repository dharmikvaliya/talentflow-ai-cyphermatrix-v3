import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { fetchCurrentUser, loginUser, registerUser, bootstrapAdminUser } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    const token = localStorage.getItem('talentflow_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const res = await fetchCurrentUser();
      setUser(res.user);
    } catch {
      localStorage.removeItem('talentflow_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const login = async (email, password) => {
    const res = await loginUser(email, password);
    localStorage.setItem('talentflow_token', res.token);
    setUser(res.user);
    return res.user;
  };

  const register = async (payload) => {
    const res = await registerUser(payload);
    if (res.token) {
      localStorage.setItem('talentflow_token', res.token);
      setUser(res.user);
    }
    return res;
  };

  const bootstrapAdmin = async (payload) => {
    const res = await bootstrapAdminUser(payload);
    localStorage.setItem('talentflow_token', res.token);
    setUser(res.user);
    return res.user;
  };

  const logout = () => {
    localStorage.removeItem('talentflow_token');
    setUser(null);
  };

  const hasPermission = (perm) => {
    if (!user || !Array.isArray(user.permissions)) return false;
    return user.permissions.includes(perm);
  };

  const isAdmin = user?.role === 'ADMIN';

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        bootstrapAdmin,
        logout,
        hasPermission,
        isAdmin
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
