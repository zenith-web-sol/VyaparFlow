import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../constants/roles.js';
import { dashboardQuery, analyticsQuery } from '../validators/analytics.validators.js';
import * as controller from '../controllers/analytics.controller.js';

// The dashboard is for everyone (the service leaves out profit, cost and
// supplier figures for staff). Full analytics is owner-only.
export const dashboardRouter = Router();
dashboardRouter.use(protect);
dashboardRouter.get('/', validate({ query: dashboardQuery }), controller.dashboard);

const router = Router();
router.use(protect, authorize(ROLES.OWNER));
router.get('/', validate({ query: analyticsQuery }), controller.analytics);

export default router;
