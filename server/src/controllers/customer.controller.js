import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../utils/response.js';
import * as customerService from '../services/customer.service.js';

export const list = asyncHandler(async (req, res) => {
  sendSuccess(res, await customerService.listCustomers(req.user, req.query));
});

export const get = asyncHandler(async (req, res) => {
  sendSuccess(res, { customer: await customerService.getCustomer(req.user, req.params.id) });
});

export const create = asyncHandler(async (req, res) => {
  sendCreated(res, { customer: await customerService.createCustomer(req.user, req.body) }, 'Customer added');
});

export const update = asyncHandler(async (req, res) => {
  sendSuccess(res, { customer: await customerService.updateCustomer(req.user, req.params.id, req.body) }, 'Customer updated');
});

export const archive = asyncHandler(async (req, res) => {
  sendSuccess(res, { customer: await customerService.setArchived(req.user, req.params.id, true) }, 'Customer archived');
});

export const restore = asyncHandler(async (req, res) => {
  sendSuccess(res, { customer: await customerService.setArchived(req.user, req.params.id, false) }, 'Customer restored');
});

export const recordPayment = asyncHandler(async (req, res) => {
  sendCreated(res, await customerService.recordPayment(req.user, req.params.id, req.body), 'Payment recorded');
});

export const listPayments = asyncHandler(async (req, res) => {
  sendSuccess(res, await customerService.listPayments(req.user, req.params.id, req.query));
});
