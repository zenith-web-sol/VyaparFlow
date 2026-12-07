import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../utils/response.js';
import * as categoryService from '../services/category.service.js';

export const list = asyncHandler(async (req, res) => {
  sendSuccess(res, { items: await categoryService.listCategories(req.user.business) });
});

export const create = asyncHandler(async (req, res) => {
  const category = await categoryService.createCategory(req.user.business, req.body);
  sendCreated(res, { category }, 'Category added');
});

export const update = asyncHandler(async (req, res) => {
  const category = await categoryService.updateCategory(req.user.business, req.params.id, req.body);
  sendSuccess(res, { category }, 'Category renamed');
});

export const remove = asyncHandler(async (req, res) => {
  await categoryService.deleteCategory(req.user.business, req.params.id);
  sendSuccess(res, null, 'Category deleted');
});
