import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { track } from '../middleware/track.js';
import { uploadImage } from '../middleware/upload.js';
import { ROLES } from '../constants/roles.js';
import { idParams } from '../validators/common.validators.js';
import { createProductSchema, updateProductSchema, listProductsQuery } from '../validators/product.validators.js';
import { adjustStockSchema, listMovementsQuery } from '../validators/stock.validators.js';
import * as controller from '../controllers/product.controller.js';
import * as stockController from '../controllers/stock.controller.js';

const router = Router();
router.use(protect);

const ownerOnly = authorize(ROLES.OWNER);

// Anyone in the business can look products up (staff need them to make sales).
router.get('/', validate({ query: listProductsQuery }), controller.list);
router.get('/:id', validate({ params: idParams }), controller.get);

// Only the owner changes the catalogue.
router.post('/', ownerOnly, validate({ body: createProductSchema }), track('product.created'), controller.create);
router.patch('/:id', ownerOnly, validate({ params: idParams, body: updateProductSchema }), track('product.updated'), controller.update);
router.delete('/:id', ownerOnly, validate({ params: idParams }), track('product.archived'), controller.archive);
router.post('/:id/restore', ownerOnly, validate({ params: idParams }), track('product.restored'), controller.restore);

// Stock changes. The owner adjusts; anyone in the business can read a product's history.
router.post('/:id/stock-adjustments', ownerOnly, validate({ params: idParams, body: adjustStockSchema }), track('stock.adjusted'), stockController.adjust);
router.get('/:id/stock-movements', validate({ params: idParams, query: listMovementsQuery.omit({ product: true }) }), stockController.listForProduct);

// Login, role and id are checked BEFORE the file is read from the request.
router.post('/:id/image', ownerOnly, validate({ params: idParams }), uploadImage, controller.uploadImage);
router.delete('/:id/image', ownerOnly, validate({ params: idParams }), controller.removeImage);

export default router;
