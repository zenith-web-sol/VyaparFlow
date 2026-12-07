import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import * as controller from '../controllers/rates.controller.js';

const router = Router();
router.get('/', protect, controller.get);
export default router;
