import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { track } from '../middleware/track.js';
import { ROLES } from '../constants/roles.js';
import { idParams } from '../validators/common.validators.js';
import { createStaffSchema, renameStaffSchema, resetPasswordSchema } from '../validators/team.validators.js';
import * as controller from '../controllers/team.controller.js';

const router = Router();
router.use(protect, authorize(ROLES.OWNER));

router.get('/', controller.list);
router.post('/', validate({ body: createStaffSchema }), track('team.created'), controller.create);
router.patch('/:id', validate({ params: idParams, body: renameStaffSchema }), track('team.renamed'), controller.rename);
router.post('/:id/deactivate', validate({ params: idParams }), track('team.deactivated'), controller.deactivate);
router.post('/:id/activate', validate({ params: idParams }), track('team.activated'), controller.activate);
router.post('/:id/reset-password', validate({ params: idParams, body: resetPasswordSchema }), track('team.password_reset'), controller.resetPassword);

export default router;
