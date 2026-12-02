/**
 * @file client/src/context/AuthContext.jsx
 * @description Authentication state provider managing JWT persistence,
 * session restoration (/api/auth/me), login, registration, and logout.
 */

import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

/**
 * Provide authentication state and helpers across the React component tree.
 *
 * @param {{ children: React.ReactNode }} props - Component props.
 * @returns {JSX.Element} AuthContext provider.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const token = localStorage.getItem('osny_token');
    if (!token) {
      setLoading(false);
      return;
    }

    api
      .get('/auth/me')
      .then((res) => {
        if (active) setUser(res.data.user);
      })
      .catch(() => {
        localStorage.removeItem('osny_token');
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  /**
   * Sign in with email and password, persisting the returned JWT.
   *
   * @param {string} email - User email address.
   * @param {string} password - Plaintext password.
   * @returns {Promise<object>} Authenticated user record.
   */
  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('osny_token', res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  /**
   * Register a new citizen/field reporter account and sign in immediately.
   *
   * @param {{ name: string, email: string, password: string }} payload - Registration fields.
   * @returns {Promise<object>} Newly created user record.
   */
  const register = async (payload) => {
    const res = await api.post('/auth/register', payload);
    localStorage.setItem('osny_token', res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  /**
   * Clear JWT token and reset active user session.
   *
   * @returns {void}
   */
  const logout = () => {
    localStorage.removeItem('osny_token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

/**
 * Hook to access current auth state and actions.
 *
 * @returns {{ user: object|null, loading: boolean, login: Function, register: Function, logout: Function }}
 */
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
