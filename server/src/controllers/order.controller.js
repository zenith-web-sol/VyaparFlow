import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../utils/response.js';
import * as orderService from '../services/order.service.js';
import { createInvoicePdf, loadInvoiceData } from '../services/invoice.service.js';

export const list = asyncHandler(async (req, res) => {
  sendSuccess(res, await orderService.listOrders(req.user, req.query));
});
export const get = asyncHandler(async (req, res) => {
  sendSuccess(res, { order: await orderService.getOrder(req.user, req.params.id) });
});
export const create = asyncHandler(async (req, res) => {
  sendCreated(res, { order: await orderService.createOrder(req.user, req.body) }, 'Order created');
});
export const cancel = asyncHandler(async (req, res) => {
  sendSuccess(res, { order: await orderService.cancelOrder(req.user, req.params.id) }, 'Order cancelled');
});

// Streams the invoice as a PDF file. Anything that can fail (not found, wrong
// business) happens BEFORE the first byte is sent, so errors still come back as JSON.
export const invoice = asyncHandler(async (req, res) => {
  const data = await loadInvoiceData(req.user, req.params.id);
  const doc = createInvoicePdf(data);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${data.order.number}.pdf"`);
  res.setHeader('Cache-Control', 'no-store');
  doc.on('error', (error) => {
    console.error('Invoice PDF failed:', error.message);
    res.destroy(error);
  });
  doc.pipe(res);
  doc.end();
});
