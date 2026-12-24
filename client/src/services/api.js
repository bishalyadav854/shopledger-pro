import axios from 'axios';

// Local development uses Vite's /api proxy. Production must point directly to
// the Render API using VITE_API_URL (for example https://your-api.onrender.com/api).
const API_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
  timeout: 20000,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (error) => Promise.reject(error)
);

let refreshPromise = null;
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const isAuthEndpoint = /\/auth\/(login|register|refresh|logout)(\?|$)/.test(
      originalRequest?.url || ''
    );

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;
      try {
        // Share one refresh request when several API calls expire together.
        if (!refreshPromise) {
          refreshPromise = axios
            .post(`${API_URL}/auth/refresh`, {}, { withCredentials: true, timeout: 20000 })
            .finally(() => { refreshPromise = null; });
        }
        const { data } = await refreshPromise;
        const newToken = data?.data?.accessToken;
        if (!newToken) throw new Error('Refresh response did not contain an access token');
        localStorage.setItem('accessToken', newToken);
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        localStorage.removeItem('user');
        localStorage.removeItem('accessToken');
        if (window.location.pathname !== '/login') window.location.assign('/login');
        return Promise.reject(refreshError);
      }
    }
    if (error.response?.status === 402) {
      window.dispatchEvent(new Event('billing:required'));
    }
    return Promise.reject(error);
  }
);

export default api;
