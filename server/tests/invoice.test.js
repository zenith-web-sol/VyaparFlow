import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import Product from '../src/models/Product.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';
import { makeBusiness } from './helpers/fixtures.js';
import { amountInWords } from '../src/utils/amountInWords.js';
import { pdfMoney } from '../src/services/invoice.layout.js';
import { loadInvoiceData } from '../src/services/invoice.service.js';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

describe('amountInWords', () => {
  it('writes amounts the Indian way', () => {
    expect(amountInWords(0)).toBe('Zero Rupees Only');
    expect(amountInWords(100)).toBe('One Rupee Only');
    expect(amountInWords(150)).toBe('One Rupee and Fifty Paise Only');
    expect(amountInWords(5)).toBe('Five Paise Only');
    expect(amountInWords(11805000)).toBe('One Lakh Eighteen Thousand Fifty Rupees Only');
    expect(amountInWords(1180000)).toBe('Eleven Thousand Eight Hundred Rupees Only');
    expect(amountInWords(100000000)).toBe('Ten Lakh Rupees Only');
    expect(amountInWords(1000000000)).toBe('One Crore Rupees Only');
    expect(amountInWords(1234567)).toBe('Twelve Thousand Three Hundred Forty Five Rupees and Sixty Seven Paise Only');
  });
  it('formats money for the PDF with Indian grouping', () => {
    expect(pdfMoney(11800050)).toBe('Rs. 1,18,000.50');
    expect(pdfMoney(0)).toBe('Rs. 0.00');
  });
});

const binary = (res, callback) => {
  const chunks = [];
  res.on('data', (chunk) => chunks.push(chunk));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
};
const getInvoice = (auth, id) => request(app).get(`/api/orders/${id}/invoice`).set(auth || {}).buffer(true).parse(binary);
const pageCount = (buffer) => (buffer.toString('latin1').match(/\/Type \/Page(?!s)/g) ?? []).length;

async function setup() {
  const a = await makeBusiness('Alpha', 'a@test.com');
  await request(app).patch('/api/business').set(a.owner).send({ taxId: '09AAAAA0000A1Z5', phone: '9876543210', invoiceNote: 'Thank you!' });
  const product = (await request(app).post('/api/products').set(a.owner).send({ name: 'Basmati Rice', sku: 'RICE', sellingPrice: 10000, costPrice: 7000, stock: 100, taxRate: 18 })).body.data.product;
  const customer = (await request(app).post('/api/customers').set(a.owner).send({ name: 'Sharma Traders' })).body.data.customer;
  const sell = (body) => request(app).post('/api/orders').set(a.owner).send(body);
  return { a, product, customer, sell };
}

describe('invoice PDF', () => {
  it('downloads a real PDF named after the order number', async () => {
    const { a, product, customer, sell } = await setup();
    const order = (await sell({ customer: customer.id, items: [{ product: product.id, quantity: 2 }], amountPaid: 5000, paymentMethod: 'upi' })).body.data.order;
    const res = await getInvoice(a.owner, order.id);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toBe('attachment; filename="INV-000001.pdf"');
    expect(res.body.subarray(0, 5).toString()).toBe('%PDF-');
    expect(res.body.subarray(-8).toString()).toContain('%%EOF');
    expect(res.body.length).toBeGreaterThan(1500);
    expect(pageCount(res.body)).toBe(1);
  });

  it('works for walk-in sales, cancelled orders, and for staff', async () => {
    const { a, product, sell } = await setup();
    const walkIn = (await sell({ items: [{ product: product.id, quantity: 1 }], payInFull: true, paymentMethod: 'cash' })).body.data.order;
    expect((await getInvoice(a.staff, walkIn.id)).status).toBe(200);
    await request(app).post(`/api/orders/${walkIn.id}/cancel`).set(a.owner);
    const cancelled = await getInvoice(a.owner, walkIn.id);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('spills long orders onto more pages', async () => {
    const { a, sell } = await setup();
    await Product.insertMany(
      Array.from({ length: 45 }, (_, i) => ({ business: a.business.id, name: `Bulk item number ${i} with a fairly long descriptive name`, sku: `B${i}`, sellingPrice: 1000, costPrice: 500, stock: 10, taxRate: 5 }))
    );
    const products = await Product.find({ business: a.business.id, sku: /^B/ }).lean();
    const order = (await sell({ items: products.map((p) => ({ product: String(p._id), quantity: 1 })), payInFull: true, paymentMethod: 'cash' })).body.data.order;
    const res = await getInvoice(a.owner, order.id);
    expect(res.status).toBe(200);
    expect(pageCount(res.body)).toBeGreaterThanOrEqual(2);
  });

  it('never passes cost prices to the invoice', async () => {
    const { a, product, sell } = await setup();
    const order = (await sell({ items: [{ product: product.id, quantity: 1 }], payInFull: true, paymentMethod: 'cash' })).body.data.order;
    const data = await loadInvoiceData({ business: a.business.id, id: 'x' }, order.id);
    expect(data.order.items[0].costPrice).toBeUndefined();
    expect(data.order.items[0].unitPrice).toBe(10000);
    expect(data.business.name).toBe('Alpha');
  });

  it('keeps businesses apart and needs a login', async () => {
    const { a, product, sell } = await setup();
    const b = await makeBusiness('Beta', 'b@test.com');
    const order = (await sell({ items: [{ product: product.id, quantity: 1 }], payInFull: true, paymentMethod: 'cash' })).body.data.order;
    const other = await request(app).get(`/api/orders/${order.id}/invoice`).set(b.owner);
    expect(other.status).toBe(404);
    expect(other.headers['content-type']).toMatch(/json/);
    expect((await request(app).get(`/api/orders/${order.id}/invoice`)).status).toBe(401);
    expect((await request(app).get('/api/orders/not-an-id/invoice').set(a.owner)).status).toBe(400);
    expect(a.owner).toBeTruthy();
  });
});
