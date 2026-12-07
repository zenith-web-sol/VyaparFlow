import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listMovementsQuery } from '../validators/stock.validators.js';
import * as controller from '../controllers/stock.controller.js';

const router = Router();
router.use(protect);

// The whole business's stock history (anyone in the business may read it).
router.get('/', validate({ query: listMovementsQuery }), controller.listAll);

export default router;
