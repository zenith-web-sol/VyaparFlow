import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { track } from '../middleware/track.js';
import { ROLES } from '../constants/roles.js';
import { idParams } from '../validators/common.validators.js';
import { createCustomerSchema, updateCustomerSchema, listCustomersQuery } from '../validators/customer.validators.js';
import { paymentSchema, listPaymentsQuery } from '../validators/supplier.validators.js';
import * as controller from '../controllers/customer.controller.js';

const router = Router();
router.use(protect);

// Staff can look up, add and edit customers. Credit limits and opening balances
// are checked inside the service. Only the owner archives.
router.get('/', validate({ query: listCustomersQuery }), controller.list);
router.get('/:id', validate({ params: idParams }), controller.get);
router.post('/', validate({ body: createCustomerSchema }), track('customer.created'), controller.create);
router.patch('/:id', validate({ params: idParams, body: updateCustomerSchema }), track('customer.updated'), controller.update);
// Staff collect payments at the counter too.
router.post('/:id/payments', validate({ params: idParams, body: paymentSchema }), track('customer.payment_received'), controller.recordPayment);
router.get('/:id/payments', validate({ params: idParams, query: listPaymentsQuery }), controller.listPayments);
router.delete('/:id', authorize(ROLES.OWNER), validate({ params: idParams }), track('customer.archived'), controller.archive);
router.post('/:id/restore', authorize(ROLES.OWNER), validate({ params: idParams }), track('customer.restored'), controller.restore);

export default router;
