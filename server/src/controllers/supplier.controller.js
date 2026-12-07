import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../utils/response.js';
import * as supplierService from '../services/supplier.service.js';

export const list = asyncHandler(async (req, res) => {
  sendSuccess(res, await supplierService.listSuppliers(req.user, req.query));
});
export const get = asyncHandler(async (req, res) => {
  sendSuccess(res, { supplier: await supplierService.getSupplier(req.user, req.params.id) });
});
export const create = asyncHandler(async (req, res) => {
  sendCreated(res, { supplier: await supplierService.createSupplier(req.user, req.body) }, 'Supplier added');
});
export const update = asyncHandler(async (req, res) => {
  sendSuccess(res, { supplier: await supplierService.updateSupplier(req.user, req.params.id, req.body) }, 'Supplier updated');
});
export const archive = asyncHandler(async (req, res) => {
  sendSuccess(res, { supplier: await supplierService.setArchived(req.user, req.params.id, true) }, 'Supplier archived');
});
export const restore = asyncHandler(async (req, res) => {
  sendSuccess(res, { supplier: await supplierService.setArchived(req.user, req.params.id, false) }, 'Supplier restored');
});
export const pay = asyncHandler(async (req, res) => {
  sendCreated(res, await supplierService.recordPayment(req.user, req.params.id, req.body), 'Payment recorded');
});
export const listPayments = asyncHandler(async (req, res) => {
  sendSuccess(res, await supplierService.listPayments(req.user, req.params.id, req.query));
});
