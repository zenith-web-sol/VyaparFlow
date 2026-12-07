import { create } from 'zustand';
import * as authApi from '@/features/auth/authApi';
import { bindApiAuth, refreshSession } from '@/lib/api';
import { hasSessionHint, setSessionHint, clearSessionHint } from '@/lib/sessionHint';

// status:
//   idle            app just opened, session not checked yet
//   loading         asking the server to restore a session (silent refresh)
//   authenticated   logged in
//   unauthenticated logged out / no valid session
//
// The access token lives ONLY in this store (memory). It is deliberately not
// persisted: localStorage can be read by any script on the page (XSS). A page
// reload loses the token and bootstrap() gets a new one through the httpOnly
// refresh cookie.
export const useAuthStore = create((set, get) => ({
  user: null,
  business: null,
  accessToken: null,
  status: 'idle',

  setSession: ({ user, business, accessToken }) => {
    setSessionHint();
    set({ user, business, accessToken, status: 'authenticated' });
  },

  // After the person's own details change (two-step verification, Google link).
  setUser: (user) => set({ user }),

  // After the owner edits business settings.
  setBusiness: (business) => set({ business }),

  clearSession: () => {
    clearSessionHint();
    set({ user: null, business: null, accessToken: null, status: 'unauthenticated' });
  },

  // Called once when the app starts.
  bootstrap: async () => {
    if (get().status !== 'idle') return; // guards against StrictMode's double effect
    if (!hasSessionHint()) {
      set({ status: 'unauthenticated' });
      return;
    }
    set({ status: 'loading' });
    try {
      await refreshSession(); // on success, the api layer calls setSession for us
    } catch {
      // No valid session (or the server is unreachable): show the login page.
      if (get().status !== 'authenticated') set({ status: 'unauthenticated' });
    }
  },

  // Returns { requiresOtp: true, challengeToken } when a code must be entered
  // next; otherwise the person is logged in and nothing is returned.
  login: async (credentials) => {
    const result = await authApi.login(credentials);
    if (result.requiresOtp) return result;
    get().setSession(result);
    return null;
  },

  // Finish a login that needed an emailed code.
  verifyLogin: async (payload) => {
    get().setSession(await authApi.verifyLogin(payload));
  },

  // Google: pass the ID token from lib/firebase. Errors (no account yet, email
  // already has a password account) are thrown for the page to explain.
  googleLogin: async (idToken) => {
    get().setSession(await authApi.googleLogin(idToken));
  },

  googleRegister: async (payload) => {
    get().setSession(await authApi.googleRegister(payload));
  },

  register: async (details) => {
    get().setSession(await authApi.register(details));
  },

  logout: async () => {
    try {
      await authApi.logout(); // revokes the refresh session on the server
    } finally {
      get().clearSession(); // always log out locally, even if the call failed
    }
  },
}));

// Connect the API layer to this store.
bindApiAuth({
  getAccessToken: () => useAuthStore.getState().accessToken,
  onSession: (session) => useAuthStore.getState().setSession(session),
  onAuthFailure: () => useAuthStore.getState().clearSession(),
});
