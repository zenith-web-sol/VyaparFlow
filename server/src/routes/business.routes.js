import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { track } from '../middleware/track.js';
import { ROLES } from '../constants/roles.js';
import { updateBusinessSchema } from '../validators/business.validators.js';
import * as controller from '../controllers/business.controller.js';

const router = Router();
// Everyone gets their business from /auth/me and login. Only the owner changes it.
router.patch('/', protect, authorize(ROLES.OWNER), validate({ body: updateBusinessSchema }), track('business.updated'), controller.update);

export default router;
