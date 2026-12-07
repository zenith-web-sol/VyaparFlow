import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { protect } from '../middleware/auth.js';
import { authLimiter, loginLimiter, refreshLimiter } from '../middleware/rateLimit.js';
import {
  registerSchema,
  loginSchema,
  verifyLoginSchema,
  resendSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  googleSchema,
  googleRegisterSchema,
  twoFactorSchema,
} from '../validators/auth.validators.js';
import * as authController from '../controllers/auth.controller.js';

const router = Router();

router.post('/register', authLimiter, validate({ body: registerSchema }), authController.register);
router.post('/login', authLimiter, loginLimiter, validate({ body: loginSchema }), authController.login);
router.post('/login/verify', authLimiter, validate({ body: verifyLoginSchema }), authController.verifyLogin);
router.post('/otp/resend', authLimiter, validate({ body: resendSchema }), authController.resendCode);
router.post('/password/forgot', authLimiter, validate({ body: forgotPasswordSchema }), authController.forgotPassword);
router.post('/password/reset', authLimiter, validate({ body: resetPasswordSchema }), authController.resetPassword);
router.post('/google', authLimiter, validate({ body: googleSchema }), authController.googleLogin);
router.post('/google/register', authLimiter, validate({ body: googleRegisterSchema }), authController.googleRegister);
router.post('/google/link', protect, authLimiter, validate({ body: googleSchema }), authController.googleLink);
router.post('/2fa/request', protect, authLimiter, authController.requestSecurityCode);
router.post('/2fa', protect, authLimiter, validate({ body: twoFactorSchema }), authController.setTwoFactor);
router.post('/refresh', refreshLimiter, authController.refresh);
router.post('/logout', authController.logout);
router.get('/me', protect, authController.me);

export default router;
