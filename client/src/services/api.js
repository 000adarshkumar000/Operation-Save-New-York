/**
 * @file client/src/services/api.js
 * @description Configured Axios client attaching the JWT session token to all
 * API calls and normalizing backend error payloads.
 */

import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

// Attach persisted JWT token to every outgoing request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('osny_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * Extract a clean error message from an Axios error object.
 *
 * @param {unknown} err - Caught error from an API call.
 * @param {string} [fallback='Request failed. Please try again.'] - Default message.
 * @returns {string} Human-readable error message.
 */
export function extractErrorMessage(err, fallback = 'Request failed. Please try again.') {
  return (
    err?.response?.data?.message ||
    err?.message ||
    fallback
  );
}

export default api;
