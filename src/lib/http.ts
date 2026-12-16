import axios, { AxiosError } from 'axios';
import { API_BASE } from './config';
import { getToken } from './tokenStore';

export const http = axios.create({ baseURL: API_BASE, timeout: 15000 });

http.interceptors.request.use((cfg) => {
  const token = getToken();
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: (() => void) | null) => {
  onUnauthorized = fn;
};

http.interceptors.response.use(
  (r) => r,
  (err: AxiosError) => {
    if (err.response?.status === 401 && !err.config?.url?.includes('/auth/login')) onUnauthorized?.();
    return Promise.reject(err);
  },
);

export function errorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(err)) {
    if (!err.response) return "Can't reach the server. Check your connection and try again.";
    if (err.response.status === 429) return 'Too many requests right now. Please wait a moment and retry.';
    if (err.response.status >= 500) return 'The server had a problem. Please try again shortly.';
    const data = err.response.data as { errorMessage?: string; message?: string; error?: string } | undefined;
    const msg = data?.errorMessage || data?.message || data?.error;
    return typeof msg === 'string' && msg.length < 200 ? msg : fallback;
  }
  return err instanceof Error ? err.message : fallback;
}
