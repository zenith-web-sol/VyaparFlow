import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { track } from '../middleware/track.js';
import { ROLES } from '../constants/roles.js';
import { idParams } from '../validators/common.validators.js';
import { purchaseSchema, listPurchasesQuery } from '../validators/purchase.validators.js';
import * as controller from '../controllers/purchase.controller.js';

const router = Router();
router.use(protect, authorize(ROLES.OWNER));

router.get('/', validate({ query: listPurchasesQuery }), controller.list);
router.get('/:id', validate({ params: idParams }), controller.get);
router.post('/', validate({ body: purchaseSchema }), track('purchase.created'), controller.create);
router.put('/:id', validate({ params: idParams, body: purchaseSchema }), track('purchase.updated'), controller.update);
router.post('/:id/receive', validate({ params: idParams }), track('purchase.received'), controller.receive);
router.post('/:id/cancel', validate({ params: idParams }), track('purchase.cancelled'), controller.cancel);

export default router;
