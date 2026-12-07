import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../utils/response.js';
import * as stockService from '../services/stock.service.js';

export const adjust = asyncHandler(async (req, res) => {
  const result = await stockService.adjustStock(req.user, req.params.id, req.body);
  sendCreated(res, result, 'Stock updated');
});

export const listForProduct = asyncHandler(async (req, res) => {
  sendSuccess(res, await stockService.listMovements(req.user, { ...req.query, product: req.params.id }));
});

export const listAll = asyncHandler(async (req, res) => {
  sendSuccess(res, await stockService.listMovements(req.user, req.query));
});
