import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';
import { makeBusiness } from './helpers/fixtures.js';
import { addDays, dayString, startOfDay } from '../src/utils/zonedDates.js';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

const newProduct = async (auth, overrides = {}) =>
  (await request(app).post('/api/products').set(auth).send({ name: 'Basmati Rice', sku: 'RICE', sellingPrice: 10000, costPrice: 7000, stock: 20, unit: 'bag', taxRate: 18, ...overrides })).body.data.product;
const newCustomer = async (auth, overrides = {}) =>
  (await request(app).post('/api/customers').set(auth).send({ name: 'Sharma Traders', ...overrides })).body.data.customer;
const sell = (auth, body) => request(app).post('/api/orders').set(auth).send(body);

// Rice: sells 10000, costs 7000, 18% tax. Dal: sells 8000, costs 6000, no tax.
async function setup() {
  const a = await makeBusiness('Alpha', 'a@test.com');
  const rice = await newProduct(a.owner);
  const dal = await newProduct(a.owner, { sku: 'DAL', name: 'Toor Dal', sellingPrice: 8000, costPrice: 6000, stock: 10, taxRate: 0, lowStockThreshold: 10 });
  const customer = await newCustomer(a.owner);
  return { a, rice, dal, customer };
}

describe('dashboard', () => {
  it('adds up today, this month, profit, dues and the 7-day trend', async () => {
    const { a, rice, dal, customer } = await setup();
    // 2 rice: sales 20000, tax 3600, revenue 23600, profit 6000 (paid in full)
    await sell(a.owner, { customer: customer.id, items: [{ product: rice.id, quantity: 2 }], payInFull: true, paymentMethod: 'cash' });
    // 1 dal: sales 8000, revenue 8000, profit 2000, all on credit
    await sell(a.owner, { customer: customer.id, items: [{ product: dal.id, quantity: 1 }] });

    const res = await request(app).get('/api/dashboard').set(a.owner);
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.today).toMatchObject({ orders: 2, revenue: 31600, profit: 8000 });
    expect(d.month).toMatchObject({ orders: 2, revenue: 31600, profit: 8000 });
    expect(d.receivable).toMatchObject({ total: 8000, customers: 1 });
    expect(d.payable).toMatchObject({ total: 0 });
    expect(d.trend).toHaveLength(7);
    expect(d.trend.at(-1)).toMatchObject({ date: d.range.today, revenue: 31600, orders: 2 });
    expect(d.trend[0].revenue).toBe(0);
    expect(d.recentOrders.map((o) => o.number)).toEqual(['INV-000002', 'INV-000001']);
    expect(d.hasProducts).toBe(true);
    // stock after: rice 18, dal 9 (threshold 10) -> dal is low
    expect(d.lowStock.count).toBe(1);
    expect(d.lowStock.items[0]).toMatchObject({ sku: 'DAL', stock: 9 });
    expect(d.inventoryValue).toEqual({ cost: 18 * 7000 + 9 * 6000, retail: 18 * 10000 + 9 * 8000 });
  });

  it('does not count cancelled orders', async () => {
    const { a, rice, customer } = await setup();
    const id = (await sell(a.owner, { customer: customer.id, items: [{ product: rice.id, quantity: 2 }] })).body.data.order.id;
    await request(app).post(`/api/orders/${id}/cancel`).set(a.owner);
    const d = (await request(app).get('/api/dashboard').set(a.owner)).body.data;
    expect(d.today).toMatchObject({ orders: 0, revenue: 0, profit: 0 });
    expect(d.receivable.total).toBe(0);
  });

  it('hides profit, supplier dues and stock value from staff', async () => {
    const { a, rice, customer } = await setup();
    await sell(a.owner, { customer: customer.id, items: [{ product: rice.id, quantity: 1 }] });
    const d = (await request(app).get('/api/dashboard').set(a.staff)).body.data;
    expect(d.today.revenue).toBe(11800);
    expect(d.today.profit).toBeUndefined();
    expect(d.month.profit).toBeUndefined();
    expect(d.payable).toBeUndefined();
    expect(d.inventoryValue).toBeUndefined();
  });

  it('is empty and safe for a new business, and needs a login and a valid time zone', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const d = (await request(app).get('/api/dashboard').set(a.owner)).body.data;
    expect(d).toMatchObject({ hasProducts: false, today: { orders: 0, revenue: 0 }, receivable: { total: 0 } });
    expect((await request(app).get('/api/dashboard')).status).toBe(401);
    expect((await request(app).get('/api/dashboard?tz=Nope/Zone').set(a.owner)).status).toBe(400);
  });

  it('keeps businesses apart', async () => {
    const { a, rice, customer } = await setup();
    await sell(a.owner, { customer: customer.id, items: [{ product: rice.id, quantity: 1 }] });
    const b = await makeBusiness('Beta', 'b@test.com');
    const d = (await request(app).get('/api/dashboard').set(b.owner)).body.data;
    expect(d.today.revenue).toBe(0);
    expect(d.recentOrders).toHaveLength(0);
    expect(d.receivable.total).toBe(0);
    expect(d.inventoryValue).toEqual({ cost: 0, retail: 0 });
  });
});

describe('analytics', () => {
  it('is owner-only', async () => {
    const { a } = await setup();
    expect((await request(app).get('/api/analytics').set(a.staff)).status).toBe(403);
    expect((await request(app).get('/api/analytics')).status).toBe(401);
    expect((await request(app).get('/api/analytics').set(a.owner)).status).toBe(200);
  });

  it('summarises revenue, profit, credit, top products and top customers', async () => {
    const { a, rice, dal, customer } = await setup();
    await sell(a.owner, { customer: customer.id, items: [{ product: rice.id, quantity: 2 }], payInFull: true, paymentMethod: 'cash' });
    await sell(a.owner, { customer: customer.id, items: [{ product: dal.id, quantity: 1 }, { product: rice.id, quantity: 1 }] });
    await sell(a.owner, { items: [{ product: dal.id, quantity: 2 }], payInFull: true, paymentMethod: 'upi' }); // walk-in
    const cancel = (await sell(a.owner, { customer: customer.id, items: [{ product: dal.id, quantity: 1 }] })).body.data.order.id;
    await request(app).post(`/api/orders/${cancel}/cancel`).set(a.owner);

    const res = await request(app).get('/api/analytics').set(a.owner);
    const d = res.body.data;
    // order 1: rev 23600 sales 20000 profit 6000 paid 23600
    // order 2: rev 8000+11800=19800 sales 18000 profit 2000+3000=5000 paid 0
    // order 3: rev 16000 sales 16000 profit 4000 paid 16000
    expect(d.summary).toMatchObject({
      revenue: 23600 + 19800 + 16000,
      sales: 20000 + 18000 + 16000,
      taxCollected: 3600 + 1800,
      orders: 3,
      profit: 6000 + 5000 + 4000,
      paidAtCounter: 23600 + 16000,
      soldOnCredit: 19800,
      cancelledOrders: 1,
    });
    expect(d.summary.averageOrder).toBe(Math.round(59400 / 3));
    expect(d.summary.marginPercent).toBe(Math.round((15000 / 54000) * 1000) / 10);

    // rice: 3 units, sales 30000, profit 9000 ; dal: 3 units, sales 24000, profit 6000
    expect(d.topProducts.map((p) => p.sku)).toEqual(['RICE', 'DAL']);
    expect(d.topProducts[0]).toMatchObject({ quantity: 3, revenue: 30000, profit: 9000 });
    expect(d.topProducts[1]).toMatchObject({ quantity: 3, revenue: 24000, profit: 6000 });
    expect(d.topCustomers).toHaveLength(1); // walk-in is not a customer
    expect(d.topCustomers[0]).toMatchObject({ name: 'Sharma Traders', orders: 2, total: 23600 + 19800 });

    expect(d.range.bucket).toBe('day');
    expect(d.series).toHaveLength(30);
    expect(d.series.reduce((sum, row) => sum + row.revenue, 0)).toBe(59400);
    expect(d.series.reduce((sum, row) => sum + row.profit, 0)).toBe(15000);
    expect(d.series.at(-1).date).toBe(d.range.to);
    expect(d.series.at(-1).orders).toBe(3);
  });

  it('respects the date range and switches to months for long ranges', async () => {
    const { a, rice, customer } = await setup();
    await sell(a.owner, { customer: customer.id, items: [{ product: rice.id, quantity: 1 }] });
    const today = dayString(new Date(), 'Asia/Kolkata');

    const past = (await request(app).get(`/api/analytics?from=${addDays(today, -10)}&to=${addDays(today, -5)}`).set(a.owner)).body.data;
    expect(past.summary.orders).toBe(0);
    expect(past.series).toHaveLength(6);

    const longRange = (await request(app).get(`/api/analytics?from=${addDays(today, -200)}&to=${today}`).set(a.owner)).body.data;
    expect(longRange.range.bucket).toBe('month');
    expect(longRange.series.length).toBeGreaterThanOrEqual(7);
    expect(longRange.series.at(-1)).toMatchObject({ date: today.slice(0, 7), revenue: 11800, orders: 1 });
    expect(longRange.summary.orders).toBe(1);
  });

  it('counts an order on the right day for the business time zone', async () => {
    const { a, rice, customer } = await setup();
    await sell(a.owner, { customer: customer.id, items: [{ product: rice.id, quantity: 1 }] });
    // An order made "now" is inside today's range in any zone, and is outside a window that ended yesterday.
    for (const tz of ['Asia/Kolkata', 'America/New_York', 'Pacific/Auckland']) {
      const today = dayString(new Date(), tz);
      const inToday = (await request(app).get(`/api/analytics?from=${today}&to=${today}&tz=${encodeURIComponent(tz)}`).set(a.owner)).body.data;
      expect(inToday.summary.orders).toBe(1);
      const yesterday = addDays(today, -1);
      const before = (await request(app).get(`/api/analytics?from=${yesterday}&to=${yesterday}&tz=${encodeURIComponent(tz)}`).set(a.owner)).body.data;
      expect(before.summary.orders).toBe(0);
    }
    expect(startOfDay('2026-11-28', 'Asia/Kolkata').toISOString()).toBe('2026-11-27T18:30:00.000Z');
  });

  it('rejects bad ranges', async () => {
    const { a } = await setup();
    const get = (qs) => request(app).get(`/api/analytics?${qs}`).set(a.owner);
    expect((await get('from=2026-05-01&to=2026-04-01')).status).toBe(400);
    expect((await get('from=2026-05-01')).status).toBe(400);
    expect((await get('from=nope&to=nope')).status).toBe(400);
    expect((await get('from=2020-01-01&to=2026-01-01')).status).toBe(400);
  });

  it('keeps businesses apart', async () => {
    const { a, rice, customer } = await setup();
    await sell(a.owner, { customer: customer.id, items: [{ product: rice.id, quantity: 1 }] });
    const b = await makeBusiness('Beta', 'b@test.com');
    const d = (await request(app).get('/api/analytics').set(b.owner)).body.data;
    expect(d.summary).toMatchObject({ revenue: 0, orders: 0, profit: 0 });
    expect(d.topProducts).toHaveLength(0);
    expect(d.topCustomers).toHaveLength(0);
    expect(d.inventory.products).toBe(0);
  });
});

describe('analytics: walk-in and regular customers', () => {
  it('splits sales, profit and visits between walk-in and registered customers', async () => {
    const { a, rice, dal, customer } = await setup();
    // Walk-in: 1 dal = revenue 8000, profit 2000 (paid in cash)
    await sell(a.owner, { items: [{ product: dal.id, quantity: 1 }], payInFull: true, paymentMethod: 'cash' });
    // Walk-in: 1 rice = sales 10000 + tax 1800 = 11800, profit 3000 (upi)
    await sell(a.owner, { items: [{ product: rice.id, quantity: 1 }], payInFull: true, paymentMethod: 'upi' });
    // Customer: 2 rice = 23600, profit 6000, nothing paid (credit)
    await sell(a.owner, { customer: customer.id, items: [{ product: rice.id, quantity: 2 }] });
    // Customer again: 1 dal = 8000, profit 2000, paid in cash
    await sell(a.owner, { customer: customer.id, items: [{ product: dal.id, quantity: 1 }], payInFull: true, paymentMethod: 'cash' });

    const d = (await request(app).get('/api/analytics').set(a.owner)).body.data;
    expect(d.customerTypes.walkIn).toMatchObject({ orders: 2, revenue: 19800, profit: 5000, averageOrder: 9900, onCredit: 0 });
    expect(d.customerTypes.registered).toMatchObject({ orders: 2, revenue: 31600, profit: 8000, customers: 1, repeatCustomers: 1, onCredit: 23600 });
    expect(d.customerTypes.walkIn.sharePercent + d.customerTypes.registered.sharePercent).toBeCloseTo(100, 0);
    expect(d.customerTypes.walkIn.orders + d.customerTypes.registered.orders).toBe(d.summary.orders);
    expect(d.customerTypes.walkIn.profit + d.customerTypes.registered.profit).toBe(d.summary.profit);
  });

  it('lists payment methods and always returns seven weekdays', async () => {
    const { a, dal } = await setup();
    await sell(a.owner, { items: [{ product: dal.id, quantity: 1 }], payInFull: true, paymentMethod: 'cash' });
    await sell(a.owner, { items: [{ product: dal.id, quantity: 2 }], payInFull: true, paymentMethod: 'upi' });
    const d = (await request(app).get('/api/analytics').set(a.owner)).body.data;
    expect(d.payments).toEqual([{ method: 'upi', orders: 1, amount: 16000 }, { method: 'cash', orders: 1, amount: 8000 }]);
    expect(d.weekdays).toHaveLength(7);
    expect(d.weekdays[0].day).toBe('Monday');
    expect(d.weekdays.reduce((sum, day) => sum + day.orders, 0)).toBe(2);
  });

  it('is all zeros for a business with no sales', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const d = (await request(app).get('/api/analytics').set(a.owner)).body.data;
    expect(d.customerTypes.walkIn).toMatchObject({ orders: 0, revenue: 0, averageOrder: 0, sharePercent: 0 });
    expect(d.customerTypes.registered).toMatchObject({ orders: 0, customers: 0 });
    expect(d.payments).toEqual([]);
  });
});
