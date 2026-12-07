import { amountInWords } from '../utils/amountInWords.js';

// Draws an invoice onto a PDFKit document. This file only DRAWS; it does not import
// PDFKit, so it can be checked on its own. invoice.service.js creates the document.
//
// Money is printed as "Rs. 1,180.00": the built-in PDF fonts have no rupee symbol.
// All figures come from the saved order (the server calculated them when it was made).

const MARGIN = 40;
const INK = '#111827';
const MUTED = '#6b7280';
const LINE = '#d1d5db';
const HEAD_FILL = '#f3f4f6';

const NUMBER = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const pdfMoney = (paise) => `Rs. ${NUMBER.format((paise ?? 0) / 100)}`;

const dateText = (value, timeZone) =>
  new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone }).format(new Date(value));

const METHODS = { cash: 'Cash', upi: 'UPI', bank: 'Bank transfer', cheque: 'Cheque', other: 'Other' };

const addressLines = (address = {}) =>
  [address.line1, [address.city, address.state].filter(Boolean).join(', '), address.pincode].filter(Boolean);

export function drawInvoice(doc, { business, order, customer }, { fonts = { regular: 'Helvetica', bold: 'Helvetica-Bold' }, timeZone = 'Asia/Kolkata' } = {}) {
  const pageWidth = doc.page.width;
  const pageHeight = doc.page.height;
  const left = MARGIN;
  const right = pageWidth - MARGIN;
  const width = right - left;
  const bottomLimit = pageHeight - MARGIN - 20;
  const cancelled = order.status === 'cancelled';

  const text = (value, x, y, options = {}, { font = fonts.regular, size = 9.5, color = INK } = {}) => {
    doc.font(font).fontSize(size).fillColor(color).text(String(value), x, y, { lineBreak: true, ...options });
  };
  const heightOf = (value, w, { font = fonts.regular, size = 9.5 } = {}) => {
    doc.font(font).fontSize(size);
    return doc.heightOfString(String(value), { width: w });
  };
  const rule = (y, color = LINE) => {
    doc.save().moveTo(left, y).lineTo(right, y).lineWidth(0.7).strokeColor(color).stroke().restore();
  };

  const watermark = () => {
    if (!cancelled) return;
    doc.save();
    doc.rotate(-35, { origin: [pageWidth / 2, pageHeight / 2] });
    doc.font(fonts.bold).fontSize(96).fillColor('#e5e7eb');
    doc.text('CANCELLED', 0, pageHeight / 2 - 50, { width: pageWidth, align: 'center', lineBreak: false });
    doc.restore();
  };

  // ---- Header: business on the left, invoice title and number on the right ----
  watermark();
  let y = MARGIN;
  const halfWidth = width / 2 - 10;

  text(business.name, left, y, { width: halfWidth }, { font: fonts.bold, size: 17 });
  y += heightOf(business.name, halfWidth, { font: fonts.bold, size: 17 }) + 4;
  const businessLines = [
    ...addressLines(business.address),
    business.phone && `Phone: ${business.phone}`,
    business.email && `Email: ${business.email}`,
    business.taxId && `GSTIN: ${business.taxId}`,
  ].filter(Boolean);
  for (const line of businessLines) {
    text(line, left, y, { width: halfWidth }, { size: 9, color: MUTED });
    y += heightOf(line, halfWidth, { size: 9 }) + 1;
  }
  const leftBottom = y;

  let ry = MARGIN;
  const title = business.taxId ? 'TAX INVOICE' : 'INVOICE';
  text(title, left + width / 2, ry, { width: width / 2, align: 'right' }, { font: fonts.bold, size: 20 });
  ry += 28;
  text(`Invoice no: ${order.number}`, left + width / 2, ry, { width: width / 2, align: 'right' }, { font: fonts.bold, size: 10 });
  ry += 15;
  text(`Date: ${dateText(order.createdAt, timeZone)}`, left + width / 2, ry, { width: width / 2, align: 'right' }, { size: 10 });
  ry += 15;
  if (cancelled) {
    text('This invoice has been cancelled', left + width / 2, ry, { width: width / 2, align: 'right' }, { font: fonts.bold, size: 10, color: '#b91c1c' });
    ry += 15;
  }

  y = Math.max(leftBottom, ry) + 12;
  rule(y);
  y += 12;

  // ---- Bill to / payment ----
  const billTop = y;
  text('Bill to', left, y, { width: halfWidth }, { size: 8.5, color: MUTED });
  y += 13;
  const billName = customer ? customer.name : 'Walk-in customer';
  text(billName, left, y, { width: halfWidth }, { font: fonts.bold, size: 11 });
  y += heightOf(billName, halfWidth, { font: fonts.bold, size: 11 }) + 2;
  const customerLines = customer
    ? [customer.company, ...addressLines(customer.address), customer.phone && `Phone: ${customer.phone}`, customer.gstin && `GSTIN: ${customer.gstin}`].filter(Boolean)
    : [];
  for (const line of customerLines) {
    text(line, left, y, { width: halfWidth }, { size: 9 });
    y += heightOf(line, halfWidth, { size: 9 }) + 1;
  }
  const billBottom = y;

  const credit = order.total - order.amountPaid;
  const payX = left + width / 2 + 10;
  let py = billTop;
  text('Payment', payX, py, { width: halfWidth, align: 'right' }, { size: 8.5, color: MUTED });
  py += 13;
  const paymentLines = [];
  if (order.amountPaid > 0) paymentLines.push(`Paid at sale: ${pdfMoney(order.amountPaid)}${order.paymentMethod ? ` (${METHODS[order.paymentMethod] ?? order.paymentMethod})` : ''}`);
  if (credit > 0) paymentLines.push(`On credit: ${pdfMoney(credit)}`);
  if (paymentLines.length === 0) paymentLines.push('Nothing to pay');
  for (const line of paymentLines) {
    text(line, payX, py, { width: halfWidth, align: 'right' }, { size: 10 });
    py += 14;
  }

  y = Math.max(billBottom, py) + 14;

  // ---- Items table ----
  const cols = [
    { key: 'n', label: '#', w: 24, align: 'left' },
    { key: 'item', label: 'Item', w: width - 24 - 50 - 72 - 40 - 72 - 76, align: 'left' },
    { key: 'qty', label: 'Qty', w: 50, align: 'right' },
    { key: 'rate', label: 'Rate', w: 72, align: 'right' },
    { key: 'taxp', label: 'Tax %', w: 40, align: 'right' },
    { key: 'tax', label: 'Tax', w: 72, align: 'right' },
    { key: 'amount', label: 'Amount', w: 76, align: 'right' },
  ];
  const pad = 4;
  const xOf = (index) => left + cols.slice(0, index).reduce((sum, c) => sum + c.w, 0);

  const drawTableHead = () => {
    doc.save().rect(left, y, width, 20).fill(HEAD_FILL).restore();
    cols.forEach((col, index) => {
      text(col.label, xOf(index) + pad, y + 6, { width: col.w - pad * 2, align: col.align, lineBreak: false }, { font: fonts.bold, size: 9 });
    });
    y += 20;
  };
  const newPage = () => {
    doc.addPage();
    watermark();
    y = MARGIN;
  };

  drawTableHead();
  order.items.forEach((item, index) => {
    const nameText = item.name;
    const itemWidth = cols[1].w - pad * 2;
    const nameHeight = heightOf(nameText, itemWidth, { font: fonts.bold, size: 9.5 });
    const rowHeight = nameHeight + 12 + 10; // name, then SKU line, with padding
    if (y + rowHeight > bottomLimit) {
      newPage();
      drawTableHead();
    }
    const cells = {
      n: String(index + 1),
      qty: `${item.quantity} ${item.unit ?? ''}`.trim(),
      rate: pdfMoney(item.unitPrice),
      taxp: `${item.taxRate}%`,
      tax: pdfMoney(item.taxAmount),
      amount: pdfMoney(item.lineTotal),
    };
    cols.forEach((col, colIndex) => {
      if (col.key === 'item') return;
      text(cells[col.key], xOf(colIndex) + pad, y + 5, { width: col.w - pad * 2, align: col.align, lineBreak: false }, { size: 9.5 });
    });
    text(nameText, xOf(1) + pad, y + 5, { width: itemWidth }, { font: fonts.bold, size: 9.5 });
    text(`SKU: ${item.sku}`, xOf(1) + pad, y + 5 + nameHeight + 1, { width: itemWidth, lineBreak: false }, { size: 8, color: MUTED });
    y += rowHeight;
    rule(y);
  });

  // ---- Totals ----
  const totalsHeight = 4 * 16 + 40 + 70;
  if (y + totalsHeight > bottomLimit) newPage();
  y += 12;
  const boxW = 230;
  const boxX = right - boxW;
  const totalRow = (label, value, { bold = false, size = 10, gap = 16 } = {}) => {
    text(label, boxX, y, { width: boxW - 100, lineBreak: false }, { font: bold ? fonts.bold : fonts.regular, size });
    text(value, boxX + boxW - 100, y, { width: 100, align: 'right', lineBreak: false }, { font: bold ? fonts.bold : fonts.regular, size });
    y += gap;
  };
  const wordsTop = y;
  totalRow('Subtotal', pdfMoney(order.subtotal));
  totalRow(`Tax (${business.taxConfig?.label || 'Tax'})`, pdfMoney(order.taxTotal));
  doc.save().moveTo(boxX, y - 2).lineTo(right, y - 2).lineWidth(0.7).strokeColor(INK).stroke().restore();
  y += 3;
  totalRow('Total', pdfMoney(order.total), { bold: true, size: 12, gap: 20 });
  if (order.amountPaid > 0) totalRow('Paid at sale', pdfMoney(order.amountPaid));
  if (credit > 0) totalRow('On credit', pdfMoney(credit), { bold: true });

  // Amount in words, to the left of the totals.
  const words = `Amount in words: ${amountInWords(order.total)}`;
  text(words, left, wordsTop, { width: width - boxW - 20 }, { size: 9, color: MUTED });
  y = Math.max(y, wordsTop + heightOf(words, width - boxW - 20, { size: 9 })) + 14;

  // ---- Notes and footer ----
  const notes = [order.notes && `Notes: ${order.notes}`, business.invoiceNote].filter(Boolean);
  for (const note of notes) {
    const h = heightOf(note, width, { size: 9 });
    if (y + h > bottomLimit) newPage();
    text(note, left, y, { width }, { size: 9 });
    y += h + 8;
  }
  if (y + 14 > bottomLimit) newPage();
  rule(y + 2);
  text('This is a computer-generated invoice.', left, y + 8, { width, align: 'center', lineBreak: false }, { size: 8, color: MUTED });
}
