import axios from 'axios';
import { t } from '@/lib/i18n';

const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const createClient = () =>
  axios.create({
    baseURL,
    withCredentials: true, // lets the browser send the httpOnly refresh cookie
    // Render's free plan puts the API to sleep after 15 idle minutes; waking it takes
    // up to a minute, so the first request after a break needs a long timeout.
    timeout: 60000,
  });

// `api` is used by the whole app. `rawApi` has no interceptors and is used only
// to call /auth/refresh, so a failing refresh can never trigger another refresh.
export const api = createClient();
const rawApi = createClient();

// The auth store plugs itself in here (see store/authStore.js). Injecting these
// functions, instead of importing the store, avoids a circular import.
let handlers = {
  getAccessToken: () => null,
  onSession: () => {},
  onAuthFailure: () => {},
};

export function bindApiAuth(next) {
  handlers = { ...handlers, ...next };
}

// ---- Silent token refresh ---------------------------------------------------

// ONE refresh at a time. If several requests (or React StrictMode's double
// effect in development) ask for a refresh together, they all share the same
// promise. This matters because the server rotates refresh tokens: sending the
// same token twice looks like token theft and logs the user out everywhere.
let inFlightRefresh = null;

export function refreshSession() {
  if (!inFlightRefresh) {
    inFlightRefresh = rawApi
      .post('/auth/refresh')
      .then((res) => {
        const session = res.data.data; // { user, business, accessToken }
        handlers.onSession(session);
        return session;
      })
      .catch((error) => {
        // Only a real "your session is invalid" answer logs the user out.
        // A network error or a sleeping server must not.
        const status = error.response?.status;
        if (status === 401 || status === 403) handlers.onAuthFailure();
        throw error;
      })
      .finally(() => {
        inFlightRefresh = null;
      });
  }
  return inFlightRefresh;
}

const AUTH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];
const isAuthRequest = (url = '') => AUTH_PATHS.some((path) => url.includes(path));

// Attach the in-memory access token to every request.
api.interceptors.request.use((config) => {
  const token = handlers.getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// If the access token expired (401), refresh once and replay the request.
// Login/register 401s are real "wrong password" answers, so they pass through.
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const unauthorized = error.response?.status === 401;

    if (!unauthorized || !original || original._retried || isAuthRequest(original.url)) {
      throw error;
    }

    original._retried = true;
    try {
      await refreshSession(); // updates the store, so the request interceptor picks up the new token
    } catch {
      throw error; // refresh failed: surface the original 401 (the store handles logout)
    }
    return api(original); // replay once; any error from the replay propagates as-is
  }
);

// ---- Error helpers ----------------------------------------------------------

// Turn any axios failure into a plain, user-friendly message.
export function getErrorMessage(error) {
  if (error.response?.data?.message) return t(error.response.data.message);
  if (error.code === 'ECONNABORTED') return t('The server took too long to respond');
  if (error.request) return t('Cannot reach the server. Is it running?');
  return error.message || t('Something went wrong');
}
