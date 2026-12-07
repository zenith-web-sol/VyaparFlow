import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import Customer from '../src/models/Customer.js';
import Order from '../src/models/Order.js';
import Product from '../src/models/Product.js';
import StockMovement from '../src/models/StockMovement.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';
import { makeBusiness } from './helpers/fixtures.js';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

const newProduct = async (auth, overrides = {}) =>
  (await request(app).post('/api/products').set(auth).send({ name: 'Basmati Rice', sku: 'RICE', sellingPrice: 10000, costPrice: 7000, stock: 10, unit: 'bag', ...overrides })).body.data.product;
const newCustomer = async (auth, overrides = {}) =>
  (await request(app).post('/api/customers').set(auth).send({ name: 'Sharma Traders', ...overrides })).body.data.customer;

const sell = (auth, body) => request(app).post('/api/orders').set(auth).send(body);
const stockOf = async (id) => (await Product.findById(id).lean()).stock;
const owes = async (id) => (await Customer.findById(id).lean()).balance;

// Rice: 18% tax, Rs 100, stock 10. Dal: untaxed, Rs 80, stock 5.
async function setup() {
  const a = await makeBusiness('Alpha', 'a@test.com');
  const rice = await newProduct(a.owner, { taxRate: 18 });
  const dal = await newProduct(a.owner, { sku: 'DAL', name: 'Toor Dal', sellingPrice: 8000, costPrice: 6000, stock: 5, taxRate: 0 });
  const customer = await newCustomer(a.owner);
  return { a, rice, dal, customer };
}

describe('creating an order', () => {
  it('takes prices and tax from the product records, never from the request', async () => {
    const { a, rice, dal, customer } = await setup();
    const res = await sell(a.owner, {
      customer: customer.id,
      items: [
        { product: rice.id, quantity: 2, unitPrice: 1, taxRate: 0 }, // extra fields are ignored
        { product: dal.id, quantity: 3 },
      ],
      amountPaid: 10000,
      paymentMethod: 'cash',
      total: 1,
    });
    expect(res.status).toBe(201);
    const order = res.body.data.order;
    expect(order.number).toBe('INV-000001');
    // rice 2 x 10000 = 20000 + 18% = 3600 ; dal 3 x 8000 = 24000, no tax
    expect(order.subtotal).toBe(44000);
    expect(order.taxTotal).toBe(3600);
    expect(order.total).toBe(47600);
    expect(order.items.find((i) => i.sku === 'RICE')).toMatchObject({ unitPrice: 10000, taxRate: 18, lineTotal: 23600, costPrice: 7000 });
    expect(order.customer.name).toBe('Sharma Traders');
  });

  it('takes the stock out, writes ledger rows and puts the unpaid part on the customer', async () => {
    const { a, rice, dal, customer } = await setup();
    const res = await sell(a.owner, { customer: customer.id, items: [{ product: rice.id, quantity: 2 }, { product: dal.id, quantity: 3 }], amountPaid: 10000, paymentMethod: 'upi' });
    expect(res.status).toBe(201);
    expect(await stockOf(rice.id)).toBe(8);
    expect(await stockOf(dal.id)).toBe(2);
    expect(await owes(customer.id)).toBe(47600 - 10000);
    const rows = await StockMovement.find({ type: 'sale' }).lean();
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => String(r.product) === rice.id)).toMatchObject({ quantityChange: -2, stockAfter: 8, note: 'INV-000001' });
  });

  it('numbers orders in sequence', async () => {
    const { a, rice } = await setup();
    const one = await sell(a.owner, { items: [{ product: rice.id, quantity: 1 }], amountPaid: 11800, paymentMethod: 'cash' });
    const two = await sell(a.owner, { items: [{ product: rice.id, quantity: 1 }], amountPaid: 11800, paymentMethod: 'cash' });
    expect([one.body.data.order.number, two.body.data.order.number]).toEqual(['INV-000001', 'INV-000002']);
  });

  it('requires walk-in customers to pay in full', async () => {
    const { a, rice } = await setup();
    const res = await sell(a.owner, { items: [{ product: rice.id, quantity: 1 }], amountPaid: 100, paymentMethod: 'cash' });
    expect(res.status).toBe(400);
    expect(await stockOf(rice.id)).toBe(10);
    const ok = await sell(a.owner, { customer: '', items: [{ product: rice.id, quantity: 1 }], amountPaid: 11800, paymentMethod: 'cash' });
    expect(ok.status).toBe(201);
    expect(ok.body.data.order.customer).toBeNull();
  });

  it('lets the client ask for "paid in full" without knowing the total', async () => {
    const { a, rice, customer } = await setup();
    const res = await sell(a.owner, { customer: customer.id, items: [{ product: rice.id, quantity: 2 }], payInFull: true, paymentMethod: 'upi' });
    expect(res.status).toBe(201);
    expect(res.body.data.order.total).toBe(23600);
    expect(res.body.data.order.amountPaid).toBe(23600);
    expect(await owes(customer.id)).toBe(0);
    const walkIn = await sell(a.owner, { items: [{ product: rice.id, quantity: 1 }], payInFull: true, paymentMethod: 'cash' });
    expect(walkIn.status).toBe(201);
    expect((await sell(a.owner, { items: [{ product: rice.id, quantity: 1 }], payInFull: true })).status).toBe(400); // method missing
  });

  it('rejects overpaying, a missing payment method, empty orders and duplicate products', async () => {
    const { a, rice, customer } = await setup();
    const base = { customer: customer.id, items: [{ product: rice.id, quantity: 1 }] };
    expect((await sell(a.owner, { ...base, amountPaid: 99999, paymentMethod: 'cash' })).status).toBe(400);
    expect((await sell(a.owner, { ...base, amountPaid: 100 })).status).toBe(400);
    expect((await sell(a.owner, { customer: customer.id, items: [] })).status).toBe(400);
    expect((await sell(a.owner, { customer: customer.id, items: [{ product: rice.id, quantity: 1 }, { product: rice.id, quantity: 2 }] })).status).toBe(400);
    expect((await sell(a.owner, { ...base, items: [{ product: rice.id, quantity: 0 }] })).status).toBe(400);
    expect(await stockOf(rice.id)).toBe(10);
    expect(await Order.countDocuments()).toBe(0);
  });

  it('refuses to oversell, and changes nothing when one line is short', async () => {
    const { a, rice, dal, customer } = await setup();
    const res = await sell(a.owner, { customer: customer.id, items: [{ product: rice.id, quantity: 2 }, { product: dal.id, quantity: 6 }] });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/Toor Dal/);
    expect(await stockOf(rice.id)).toBe(10); // the rice line was rolled back
    expect(await stockOf(dal.id)).toBe(5);
    expect(await owes(customer.id)).toBe(0);
    expect(await Order.countDocuments()).toBe(0);
    expect(await StockMovement.countDocuments({ type: 'sale' })).toBe(0);
  });

  it('cannot oversell when many orders arrive at once', async () => {
    const { a, dal, customer } = await setup(); // 5 dal in stock
    const results = await Promise.all(Array.from({ length: 8 }, () => sell(a.owner, { customer: customer.id, items: [{ product: dal.id, quantity: 1 }] })));
    expect(results.filter((r) => r.status === 201)).toHaveLength(5);
    expect(results.filter((r) => r.status === 409)).toHaveLength(3);
    expect(await stockOf(dal.id)).toBe(0);
    expect(await owes(customer.id)).toBe(5 * 8000);
    expect(await Order.countDocuments()).toBe(5);
    const numbers = (await Order.find().lean()).map((o) => o.number);
    expect(new Set(numbers).size).toBe(5);
  });

  it('enforces the credit limit', async () => {
    const { a, rice } = await setup();
    const limited = await newCustomer(a.owner, { name: 'Limited', creditLimit: 20000, openingBalance: 5000 });
    // 1 rice = 11800 -> balance 16800, within the limit
    expect((await sell(a.owner, { customer: limited.id, items: [{ product: rice.id, quantity: 1 }] })).status).toBe(201);
    expect(await owes(limited.id)).toBe(16800);
    // another 11800 would reach 28600, over 20000
    const res = await sell(a.owner, { customer: limited.id, items: [{ product: rice.id, quantity: 1 }] });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/credit limit/);
    expect(await owes(limited.id)).toBe(16800);
    expect(await stockOf(rice.id)).toBe(9);
    // paying enough at the counter keeps it under the limit
    expect((await sell(a.owner, { customer: limited.id, items: [{ product: rice.id, quantity: 1 }], amountPaid: 11800, paymentMethod: 'cash' })).status).toBe(201);
  });

  it('refuses archived products and archived customers', async () => {
    const { a, rice, dal, customer } = await setup();
    await request(app).delete(`/api/products/${dal.id}`).set(a.owner);
    expect((await sell(a.owner, { customer: customer.id, items: [{ product: dal.id, quantity: 1 }] })).status).toBe(400);
    await request(app).delete(`/api/customers/${customer.id}`).set(a.owner);
    expect((await sell(a.owner, { customer: customer.id, items: [{ product: rice.id, quantity: 1 }] })).status).toBe(400);
    expect(await stockOf(rice.id)).toBe(10);
  });
});

describe('staff and owner', () => {
  it('lets staff sell, hides cost prices from them, and keeps cancelling for the owner', async () => {
    const { a, rice, customer } = await setup();
    const res = await sell(a.staff, { customer: customer.id, items: [{ product: rice.id, quantity: 1 }] });
    expect(res.status).toBe(201);
    expect(res.body.data.order.items[0].costPrice).toBeUndefined();
    const id = res.body.data.order.id;
    const asStaff = await request(app).get(`/api/orders/${id}`).set(a.staff);
    expect(asStaff.body.data.order.items[0].costPrice).toBeUndefined();
    const asOwner = await request(app).get(`/api/orders/${id}`).set(a.owner);
    expect(asOwner.body.data.order.items[0].costPrice).toBe(7000);
    expect((await request(app).post(`/api/orders/${id}/cancel`).set(a.staff)).status).toBe(403);
    expect((await request(app).post(`/api/orders/${id}/cancel`).set(a.owner)).status).toBe(200);
  });
});

describe('cancelling an order', () => {
  it('puts the stock back and takes the unpaid part off the customer', async () => {
    const { a, rice, customer } = await setup();
    const id = (await sell(a.owner, { customer: customer.id, items: [{ product: rice.id, quantity: 4 }], amountPaid: 10000, paymentMethod: 'cash' })).body.data.order.id;
    expect(await stockOf(rice.id)).toBe(6);
    expect(await owes(customer.id)).toBe(47200 - 10000);

    const res = await request(app).post(`/api/orders/${id}/cancel`).set(a.owner);
    expect(res.status).toBe(200);
    expect(res.body.data.order.status).toBe('cancelled');
    expect(await stockOf(rice.id)).toBe(10);
    expect(await owes(customer.id)).toBe(0);
    const back = await StockMovement.find({ type: 'sale_cancel' }).lean();
    expect(back).toHaveLength(1);
    expect(back[0]).toMatchObject({ quantityChange: 4, stockAfter: 10 });
  });

  it('cancels only once, even when clicked several times at once', async () => {
    const { a, rice, customer } = await setup();
    const id = (await sell(a.owner, { customer: customer.id, items: [{ product: rice.id, quantity: 2 }] })).body.data.order.id;
    const results = await Promise.all(Array.from({ length: 4 }, () => request(app).post(`/api/orders/${id}/cancel`).set(a.owner)));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(3);
    expect(await stockOf(rice.id)).toBe(10);
    expect(await owes(customer.id)).toBe(0);
    expect(await StockMovement.countDocuments({ type: 'sale_cancel' })).toBe(1);
  });

  it('refuses when the customer has already paid off part of the credit, and changes nothing', async () => {
    const { a, rice, customer } = await setup();
    const id = (await sell(a.owner, { customer: customer.id, items: [{ product: rice.id, quantity: 1 }] })).body.data.order.id; // owes 11800
    await request(app).post(`/api/customers/${customer.id}/payments`).set(a.owner).send({ amount: 5000, method: 'cash' });
    const res = await request(app).post(`/api/orders/${id}/cancel`).set(a.owner);
    expect(res.status).toBe(409);
    expect((await Order.findById(id).lean()).status).toBe('completed');
    expect(await stockOf(rice.id)).toBe(9);
    expect(await owes(customer.id)).toBe(6800);
  });
});

describe('reading orders', () => {
  it('lists newest first with filters and no item lines', async () => {
    const { a, rice, customer } = await setup();
    await sell(a.owner, { customer: customer.id, items: [{ product: rice.id, quantity: 1 }] });
    const second = (await sell(a.owner, { items: [{ product: rice.id, quantity: 1 }], amountPaid: 11800, paymentMethod: 'cash' })).body.data.order;
    await request(app).post(`/api/orders/${second.id}/cancel`).set(a.owner);

    const all = await request(app).get('/api/orders').set(a.staff);
    expect(all.body.data.items.map((o) => o.number)).toEqual(['INV-000002', 'INV-000001']);
    expect(all.body.data.items[0].items).toBeUndefined();
    expect((await request(app).get('/api/orders?status=cancelled').set(a.owner)).body.data.items).toHaveLength(1);
    expect((await request(app).get(`/api/orders?customer=${customer.id}`).set(a.owner)).body.data.items).toHaveLength(1);
    expect((await request(app).get('/api/orders?search=000002').set(a.owner)).body.data.items).toHaveLength(1);
    expect((await request(app).get('/api/orders?from=2999-01-01').set(a.owner)).body.data.items).toHaveLength(0);
  });

  it('keeps businesses apart', async () => {
    const { a, rice, customer } = await setup();
    const b = await makeBusiness('Beta', 'b@test.com');
    const id = (await sell(a.owner, { customer: customer.id, items: [{ product: rice.id, quantity: 1 }] })).body.data.order.id;
    expect((await request(app).get(`/api/orders/${id}`).set(b.owner)).status).toBe(404);
    expect((await request(app).post(`/api/orders/${id}/cancel`).set(b.owner)).status).toBe(404);
    expect((await request(app).get('/api/orders').set(b.owner)).body.data.items).toHaveLength(0);
    // Beta cannot sell Alpha's product or sell to Alpha's customer
    expect((await sell(b.owner, { items: [{ product: rice.id, quantity: 1 }], amountPaid: 11800, paymentMethod: 'cash' })).status).toBe(400);
    const betaProduct = await newProduct(b.owner, { sku: 'X' });
    expect((await sell(b.owner, { customer: customer.id, items: [{ product: betaProduct.id, quantity: 1 }] })).status).toBe(400);
    expect(await stockOf(rice.id)).toBe(9);
    expect(await owes(customer.id)).toBe(11800);
  });
});

describe('customer payments', () => {
  it('lowers the balance and records the payment, for staff too', async () => {
    const { a, customer: base } = await setup();
    const customer = await newCustomer(a.owner, { name: 'Owes', openingBalance: 10000 });
    const res = await request(app).post(`/api/customers/${customer.id}/payments`).set(a.staff).send({ amount: 4000, method: 'upi', note: 'Part payment' });
    expect(res.status).toBe(201);
    expect(res.body.data.customer.balance).toBe(6000);
    expect(await owes(customer.id)).toBe(6000);
    const list = await request(app).get(`/api/customers/${customer.id}/payments`).set(a.staff);
    expect(list.body.data.items).toHaveLength(1);
    expect(list.body.data.items[0]).toMatchObject({ amount: 4000, method: 'upi' });
    expect(base).toBeTruthy();
  });

  it('refuses paying more than is owed, and bad input', async () => {
    const { a } = await setup();
    const customer = await newCustomer(a.owner, { name: 'Owes', openingBalance: 1000 });
    const pay = (body) => request(app).post(`/api/customers/${customer.id}/payments`).set(a.owner).send(body);
    expect((await pay({ amount: 1001, method: 'cash' })).status).toBe(409);
    expect((await pay({ amount: 0, method: 'cash' })).status).toBe(400);
    expect((await pay({ amount: 10.5, method: 'cash' })).status).toBe(400);
    expect((await pay({ amount: 100, method: 'barter' })).status).toBe(400);
    expect(await owes(customer.id)).toBe(1000);
  });

  it('cannot overpay when payments arrive at the same time', async () => {
    const { a } = await setup();
    const customer = await newCustomer(a.owner, { name: 'Owes', openingBalance: 100 });
    const results = await Promise.all(Array.from({ length: 5 }, () => request(app).post(`/api/customers/${customer.id}/payments`).set(a.owner).send({ amount: 40, method: 'cash' })));
    expect(results.filter((r) => r.status === 201)).toHaveLength(2);
    expect(await owes(customer.id)).toBe(20);
  });

  it("does not touch another business's customer", async () => {
    const { a } = await setup();
    const b = await makeBusiness('Beta', 'b@test.com');
    const customer = await newCustomer(a.owner, { name: 'Owes', openingBalance: 1000 });
    expect((await request(app).post(`/api/customers/${customer.id}/payments`).set(b.owner).send({ amount: 100, method: 'cash' })).status).toBe(404);
    expect((await request(app).get(`/api/customers/${customer.id}/payments`).set(b.owner)).status).toBe(404);
    expect(await owes(customer.id)).toBe(1000);
  });
});
