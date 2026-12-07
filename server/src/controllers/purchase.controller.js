import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../utils/response.js';
import * as purchaseService from '../services/purchase.service.js';

export const list = asyncHandler(async (req, res) => {
  sendSuccess(res, await purchaseService.listPurchases(req.user, req.query));
});
export const get = asyncHandler(async (req, res) => {
  sendSuccess(res, { purchase: await purchaseService.getPurchase(req.user, req.params.id) });
});
export const create = asyncHandler(async (req, res) => {
  sendCreated(res, { purchase: await purchaseService.createPurchase(req.user, req.body) }, 'Purchase order created');
});
export const update = asyncHandler(async (req, res) => {
  sendSuccess(res, { purchase: await purchaseService.updatePurchase(req.user, req.params.id, req.body) }, 'Purchase order updated');
});
export const receive = asyncHandler(async (req, res) => {
  sendSuccess(res, { purchase: await purchaseService.receivePurchase(req.user, req.params.id) }, 'Goods received');
});
export const cancel = asyncHandler(async (req, res) => {
  sendSuccess(res, { purchase: await purchaseService.cancelPurchase(req.user, req.params.id) }, 'Purchase order cancelled');
});
