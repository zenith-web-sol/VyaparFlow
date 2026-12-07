import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { track } from '../middleware/track.js';
import { ROLES } from '../constants/roles.js';
import { idParams } from '../validators/common.validators.js';
import { orderSchema, listOrdersQuery } from '../validators/order.validators.js';
import * as controller from '../controllers/order.controller.js';

const router = Router();
router.use(protect);

// Staff make the sales; only the owner can undo one.
router.get('/', validate({ query: listOrdersQuery }), controller.list);
router.get('/:id', validate({ params: idParams }), controller.get);
router.get('/:id/invoice', validate({ params: idParams }), controller.invoice);
router.post('/', validate({ body: orderSchema }), track('order.created'), controller.create);
router.post('/:id/cancel', authorize(ROLES.OWNER), validate({ params: idParams }), track('order.cancelled'), controller.cancel);

export default router;
