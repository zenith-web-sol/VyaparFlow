import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../utils/response.js';
import { REFRESH_COOKIE, setRefreshCookie, clearRefreshCookie } from '../utils/cookies.js';
import * as authService from '../services/auth.service.js';

// Controllers stay thin: read the request, call the service, send the response.
// The refresh token goes ONLY into the httpOnly cookie, never into the JSON body.

export const register = asyncHandler(async (req, res) => {
  const { user, business, accessToken, refreshToken } = await authService.register(req.body);
  setRefreshCookie(res, refreshToken);
  sendCreated(res, { user, business, accessToken }, 'Account created');
});

// Sends a finished login: refresh token in the cookie, the rest in the body.
const sendSession = (res, result, message) => {
  const { user, business, accessToken, refreshToken } = result;
  setRefreshCookie(res, refreshToken);
  sendSuccess(res, { user, business, accessToken }, message);
};

export const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  // Two-step verification is on: no session yet, only a ticket to send back with the code.
  if (result.requiresOtp) return sendSuccess(res, { requiresOtp: true, challengeToken: result.challengeToken }, 'Enter the code we emailed you');
  return sendSession(res, result, 'Logged in');
});

export const verifyLogin = asyncHandler(async (req, res) => sendSession(res, await authService.verifyLoginCode(req.body), 'Logged in'));
export const resendCode = asyncHandler(async (req, res) => {
  await authService.resendCode(req.body);
  sendSuccess(res, { sent: true }, 'If a code can be sent, it is on its way');
});
export const forgotPassword = asyncHandler(async (req, res) =>
  sendSuccess(res, await authService.forgotPassword(req.body), 'If that email has an account, a code is on its way')
);
export const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.body);
  sendSuccess(res, null, 'Password changed. Please log in.');
});
export const requestSecurityCode = asyncHandler(async (req, res) =>
  sendSuccess(res, await authService.requestSecurityCode(req.user.id), 'We emailed you a code')
);
export const setTwoFactor = asyncHandler(async (req, res) =>
  sendSuccess(res, await authService.setTwoFactor(req.user.id, req.body), req.body.enabled ? 'Two-step verification is on' : 'Two-step verification is off')
);
export const googleLogin = asyncHandler(async (req, res) => sendSession(res, await authService.googleLogin(req.body), 'Logged in'));
export const googleRegister = asyncHandler(async (req, res) => {
  const { user, business, accessToken, refreshToken } = await authService.googleRegister(req.body);
  setRefreshCookie(res, refreshToken);
  sendCreated(res, { user, business, accessToken }, 'Account created');
});
export const googleLink = asyncHandler(async (req, res) => sendSuccess(res, await authService.googleLink(req.user.id, req.body), 'Google is connected'));

export const refresh = asyncHandler(async (req, res) => {
  try {
    const { user, business, accessToken, refreshToken } = await authService.refresh(
      req.cookies[REFRESH_COOKIE]
    );
    setRefreshCookie(res, refreshToken);
    sendSuccess(res, { user, business, accessToken });
  } catch (err) {
    clearRefreshCookie(res); // a bad cookie is useless, remove it
    throw err;
  }
});

export const logout = asyncHandler(async (req, res) => {
  await authService.logout(req.cookies[REFRESH_COOKIE]);
  clearRefreshCookie(res);
  sendSuccess(res, null, 'Logged out');
});

export const me = asyncHandler(async (req, res) => {
  sendSuccess(res, await authService.getProfile(req.user.id));
});
