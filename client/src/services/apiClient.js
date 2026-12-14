import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

let inMemoryAccessToken = null;
let onSessionExpiredCallback = null;
let refreshPromise = null;

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

export function setOnSessionExpired(callback) {
  onSessionExpiredCallback = callback;
}

export function getCsrfTokenFromCookie() {
  if (typeof document === 'undefined') return null;
  const cookies = document.cookie ? document.cookie.split('; ') : [];
  for (const cookie of cookies) {
    const eqIndex = cookie.indexOf('=');
    if (eqIndex > 0) {
      const name = cookie.slice(0, eqIndex).trim();
      if (name === 'csrfToken') {
        return decodeURIComponent(cookie.slice(eqIndex + 1));
      }
    }
  }
  return null;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  if (inMemoryAccessToken) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }

  const csrfToken = getCsrfTokenFromCookie();
  if (csrfToken && config.method && !['get', 'head', 'options'].includes(config.method.toLowerCase())) {
    config.headers['X-CSRF-Token'] = csrfToken;
  }

  return config;
});

function isAuthEndpoint(url = '') {
  return (
    url.includes('/auth/refresh') ||
    url.includes('/auth/login') ||
    url.includes('/auth/register')
  );
}

export async function performSingleFlightRefresh() {
  if (!refreshPromise) {
    const csrfToken = getCsrfTokenFromCookie();
    refreshPromise = axios
      .post(
        `${API_BASE_URL}/auth/refresh`,
        {},
        {
          withCredentials: true,
          headers: csrfToken ? { 'X-CSRF-Token': csrfToken } : {},
        }
      )
      .then((res) => {
        const nextToken = res.data?.data?.accessToken ?? null;
        setAccessToken(nextToken);
        return res.data?.data;
      })
      .catch((err) => {
        setAccessToken(null);
        throw err;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthEndpoint(originalRequest.url)
    ) {
      originalRequest._retry = true;
      try {
        const sessionData = await performSingleFlightRefresh();
        if (sessionData?.accessToken) {
          originalRequest.headers.Authorization = `Bearer ${sessionData.accessToken}`;
          return apiClient(originalRequest);
        }
      } catch (refreshError) {
        if (onSessionExpiredCallback) {
          onSessionExpiredCallback();
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export function getApiErrorMessage(error, fallback = 'Something went wrong') {
  return (
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}
