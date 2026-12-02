import axios from 'axios';

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/',
  headers: { 'Content-Type': 'application/json' },
  timeout: 20000,
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshing = false;
let waiters = [];
const settleWaiters = (error, token = null) => {
  waiters.forEach(({ resolve, reject }) => error ? reject(error) : resolve(token));
  waiters = [];
};

API.interceptors.response.use((response) => response, async (error) => {
  const original = error.config;
  if (error.response?.status !== 401 || !original || original._retry || original.url?.includes('auth/login') || original.url?.includes('auth/token/refresh')) {
    return Promise.reject(error);
  }
  const refresh = localStorage.getItem('refresh_token');
  if (!refresh) return Promise.reject(error);
  if (refreshing) {
    try { const token = await new Promise((resolve, reject) => waiters.push({ resolve, reject })); original.headers.Authorization = `Bearer ${token}`; return API(original); }
    catch (e) { return Promise.reject(e); }
  }
  original._retry = true;
  refreshing = true;
  try {
    const { data } = await axios.post(`${API.defaults.baseURL}auth/token/refresh/`, { refresh });
    localStorage.setItem('access_token', data.access);
    settleWaiters(null, data.access);
    original.headers.Authorization = `Bearer ${data.access}`;
    return API(original);
  } catch (refreshError) {
    settleWaiters(refreshError);
    ['access_token', 'refresh_token', 'user'].forEach((key) => localStorage.removeItem(key));
    window.dispatchEvent(new Event('workmate:session-expired'));
    return Promise.reject(refreshError);
  } finally { refreshing = false; }
});

export const errorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  const data = error?.response?.data;
  if (typeof data === 'string') return data;
  if (data?.detail) return data.detail;
  if (data?.error) return data.error;
  if (data?.message) return data.message;
  if (data && typeof data === 'object') {
    const first = Object.values(data)[0];
    if (Array.isArray(first)) return String(first[0]);
    if (first) return String(first);
  }
  return error?.message || fallback;
};
export default API;
