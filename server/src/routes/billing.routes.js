import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../constants/roles.js';
import { idParams } from '../validators/common.validators.js';
import { checkoutSchema, verifySchema } from '../validators/billing.validators.js';
import * as controller from '../controllers/billing.controller.js';

const router = Router();
// Billing belongs to the owner. Staff cannot see or change the plan.
router.use(protect, authorize(ROLES.OWNER));
router.get('/', controller.get);
router.post('/checkout', validate({ body: checkoutSchema }), controller.checkout);
router.post('/verify', validate({ body: verifySchema }), controller.verify);
router.get('/payments', controller.payments);
router.get('/payments/:id/receipt', validate({ params: idParams }), controller.receipt);

export default router;
