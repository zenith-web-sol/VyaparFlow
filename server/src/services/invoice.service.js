import PDFDocument from 'pdfkit';
import Business from '../models/Business.js';
import Customer from '../models/Customer.js';
import Order from '../models/Order.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { drawInvoice } from './invoice.layout.js';

// PDF invoices. The order, the business and the customer are all looked up with
// user.business, so one business can never download another's invoice.
// Cost prices are never part of an invoice.

export async function loadInvoiceData(user, orderId) {
  const order = await Order.findOne({ _id: orderId, business: user.business }).lean();
  if (!order) throw ApiError.notFound('Order not found');
  const [business, customer] = await Promise.all([
    Business.findById(user.business).lean(),
    order.customer ? Customer.findOne({ _id: order.customer, business: user.business }).lean() : null,
  ]);
  if (!business) throw ApiError.notFound('Business not found');
  const safeOrder = { ...order, items: order.items.map(({ costPrice, ...item }) => item) };
  return { business, order: safeOrder, customer };
}

// Returns a PDFKit document. The caller pipes it to the response and the PDF is
// streamed as it is drawn, so nothing large is held in memory.
export function createInvoicePdf(data, { timeZone } = {}) {
  const doc = new PDFDocument({
    size: 'A4',
    margin: 40,
    info: { Title: `Invoice ${data.order.number}`, Author: data.business.name, Producer: 'VyaparFlow' },
  });
  let fonts = { regular: 'Helvetica', bold: 'Helvetica-Bold' };
  if (env.INVOICE_FONT_REGULAR && env.INVOICE_FONT_BOLD) {
    doc.registerFont('InvoiceRegular', env.INVOICE_FONT_REGULAR);
    doc.registerFont('InvoiceBold', env.INVOICE_FONT_BOLD);
    fonts = { regular: 'InvoiceRegular', bold: 'InvoiceBold' };
  }
  drawInvoice(doc, data, { fonts, timeZone });
  return doc;
}
