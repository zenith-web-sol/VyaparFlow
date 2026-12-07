import { z } from 'zod';

export const email = z
  .string({ required_error: 'Email is required' })
  .trim()
  .toLowerCase()
  .email('Enter a valid email address')
  .max(254);

// bcrypt only uses the first 72 bytes, so we cap the length instead of
// silently ignoring the rest.
export const newPassword = z
  .string({ required_error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/\d/, 'Password must contain at least one number');

// Unknown keys (like role or business) are stripped by Zod's default behaviour,
// so a client cannot sneak extra fields into the service layer.
export const businessName = z
  .string({ required_error: 'Business name is required' })
  .trim()
  .min(2, 'Business name must be at least 2 characters')
  .max(100);

export const registerSchema = z.object({
  businessName,
  name: z
    .string({ required_error: 'Your name is required' })
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80),
  email,
  password: newPassword,
});

export const loginSchema = z.object({
  email,
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required').max(72),
});

// ---- Email codes, forgot password, Google, two-step verification ----------------
export const otpCode = z.string({ required_error: 'Enter the 6-digit code' }).trim().regex(/^\d{6}$/, 'Enter the 6-digit code');
const challengeToken = z.string({ required_error: 'Start again' }).min(20).max(100);
const idToken = z.string({ required_error: 'Google sign-in failed' }).min(100).max(5000);

export const verifyLoginSchema = z.object({ challengeToken, code: otpCode });
export const resendSchema = z.object({ challengeToken });
export const forgotPasswordSchema = z.object({ email });
export const resetPasswordSchema = z.object({ challengeToken, code: otpCode, password: newPassword });
export const googleSchema = z.object({ idToken });
export const googleRegisterSchema = z.object({ idToken, businessName });
export const twoFactorSchema = z.object({ challengeToken, code: otpCode, enabled: z.boolean({ required_error: 'Choose on or off' }) });
