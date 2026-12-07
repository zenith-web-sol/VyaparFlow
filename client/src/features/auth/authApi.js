import { api } from '@/lib/api';

// Thin wrappers around the auth endpoints. Every function returns the `data`
// part of the API response: { user, business, accessToken } or { user, business }.
const unwrap = (response) => response.data.data;

export const register = (payload) => api.post('/auth/register', payload).then(unwrap);
export const login = (payload) => api.post('/auth/login', payload).then(unwrap);
export const logout = () => api.post('/auth/logout');
export const getMe = () => api.get('/auth/me').then(unwrap);

// Sign-in codes, password reset, Google and two-step verification.
export const verifyLogin = (payload) => api.post('/auth/login/verify', payload).then(unwrap);
export const resendCode = (challengeToken) => api.post('/auth/otp/resend', { challengeToken }).then(unwrap);
export const forgotPassword = (email) => api.post('/auth/password/forgot', { email }).then(unwrap);
export const resetPassword = (payload) => api.post('/auth/password/reset', payload).then(unwrap);
export const googleLogin = (idToken) => api.post('/auth/google', { idToken }).then(unwrap);
export const googleRegister = (payload) => api.post('/auth/google/register', payload).then(unwrap);
export const googleLink = (idToken) => api.post('/auth/google/link', { idToken }).then(unwrap);
export const requestSecurityCode = () => api.post('/auth/2fa/request').then(unwrap);
export const setTwoFactor = (payload) => api.post('/auth/2fa', payload).then(unwrap);
