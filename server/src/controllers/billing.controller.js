import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../utils/response.js';
import * as billing from '../services/billing.service.js';

export const get = asyncHandler(async (req, res) => sendSuccess(res, await billing.getBilling(req.user)));
export const checkout = asyncHandler(async (req, res) => sendCreated(res, await billing.startCheckout(req.user, req.body), 'Checkout ready'));
export const verify = asyncHandler(async (req, res) => sendSuccess(res, await billing.verifyPayment(req.user, req.body), 'Payment verified'));
export const payments = asyncHandler(async (req, res) => sendSuccess(res, await billing.listPayments(req.user)));
export const receipt = asyncHandler(async (req, res) => {
  const data = await billing.loadReceipt(req.user, req.params.id);
  const doc = billing.createReceiptPdf(data);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${data.payment.receiptNumber}.pdf"`);
  res.setHeader('Cache-Control', 'no-store');
  doc.on('error', (error) => res.destroy(error));
  doc.pipe(res);
  doc.end();
});
