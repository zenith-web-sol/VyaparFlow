import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listNotificationsQuery, markReadSchema } from '../validators/notification.validators.js';
import * as controller from '../controllers/notification.controller.js';

const router = Router();
router.use(protect);

router.get('/', validate({ query: listNotificationsQuery }), controller.list);
router.post('/read', validate({ body: markReadSchema }), controller.markRead);

export default router;
