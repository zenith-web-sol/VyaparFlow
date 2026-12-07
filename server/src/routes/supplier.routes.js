import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { track } from '../middleware/track.js';
import { ROLES } from '../constants/roles.js';
import { idParams } from '../validators/common.validators.js';
import {
  createSupplierSchema,
  updateSupplierSchema,
  listSuppliersQuery,
  paymentSchema,
  listPaymentsQuery,
} from '../validators/supplier.validators.js';
import * as controller from '../controllers/supplier.controller.js';

const router = Router();
// Purchasing (suppliers, what you pay them) is the owner's area.
router.use(protect, authorize(ROLES.OWNER));

router.get('/', validate({ query: listSuppliersQuery }), controller.list);
router.get('/:id', validate({ params: idParams }), controller.get);
router.post('/', validate({ body: createSupplierSchema }), track('supplier.created'), controller.create);
router.patch('/:id', validate({ params: idParams, body: updateSupplierSchema }), track('supplier.updated'), controller.update);
router.delete('/:id', validate({ params: idParams }), track('supplier.archived'), controller.archive);
router.post('/:id/restore', validate({ params: idParams }), track('supplier.restored'), controller.restore);
router.post('/:id/payments', validate({ params: idParams, body: paymentSchema }), track('supplier.payment_made'), controller.pay);
router.get('/:id/payments', validate({ params: idParams, query: listPaymentsQuery }), controller.listPayments);

export default router;
