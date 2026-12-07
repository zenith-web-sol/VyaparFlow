import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../constants/roles.js';
import { listActivityQuery } from '../validators/activity.validators.js';
import * as controller from '../controllers/activity.controller.js';

const router = Router();
// Read-only, and owner-only. There is deliberately no way to edit or delete rows.
router.get('/', protect, authorize(ROLES.OWNER), validate({ query: listActivityQuery }), controller.list);

export default router;
