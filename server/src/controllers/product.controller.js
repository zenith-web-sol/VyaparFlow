import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../utils/response.js';
import * as productService from '../services/product.service.js';

export const list = asyncHandler(async (req, res) => {
  sendSuccess(res, await productService.listProducts(req.user, req.query));
});

export const get = asyncHandler(async (req, res) => {
  sendSuccess(res, { product: await productService.getProduct(req.user, req.params.id) });
});

export const create = asyncHandler(async (req, res) => {
  const product = await productService.createProduct(req.user, req.body);
  sendCreated(res, { product }, 'Product added');
});

export const update = asyncHandler(async (req, res) => {
  const product = await productService.updateProduct(req.user, req.params.id, req.body);
  sendSuccess(res, { product }, 'Product updated');
});

export const archive = asyncHandler(async (req, res) => {
  const product = await productService.setArchived(req.user, req.params.id, true);
  sendSuccess(res, { product }, 'Product archived');
});

export const restore = asyncHandler(async (req, res) => {
  const product = await productService.setArchived(req.user, req.params.id, false);
  sendSuccess(res, { product }, 'Product restored');
});

export const uploadImage = asyncHandler(async (req, res) => {
  const product = await productService.setProductImage(req.user, req.params.id, req.file);
  sendSuccess(res, { product }, 'Image saved');
});

export const removeImage = asyncHandler(async (req, res) => {
  const product = await productService.removeProductImage(req.user, req.params.id);
  sendSuccess(res, { product }, 'Image removed');
});
