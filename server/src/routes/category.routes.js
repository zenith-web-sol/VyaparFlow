import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { track } from '../middleware/track.js';
import { ROLES } from '../constants/roles.js';
import { idParams } from '../validators/common.validators.js';
import { categorySchema } from '../validators/category.validators.js';
import * as controller from '../controllers/category.controller.js';

const router = Router();
router.use(protect); // everything here needs a login

// Anyone in the business can read categories; only the owner changes them.
router.get('/', controller.list);
router.post('/', authorize(ROLES.OWNER), validate({ body: categorySchema }), track('category.created'), controller.create);
router.patch('/:id', authorize(ROLES.OWNER), validate({ params: idParams, body: categorySchema }), track('category.renamed'), controller.update);
router.delete('/:id', authorize(ROLES.OWNER), validate({ params: idParams }), track('category.deleted'), controller.remove);

export default router;
