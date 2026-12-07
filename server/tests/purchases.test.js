import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import Product from '../src/models/Product.js';
import StockMovement from '../src/models/StockMovement.js';
import Supplier from '../src/models/Supplier.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';
import { makeBusiness } from './helpers/fixtures.js';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

const newProduct = async (auth, overrides = {}) =>
  (await request(app).post('/api/products').set(auth).send({ name: 'Basmati Rice', sku: 'RICE', sellingPrice: 20000, stock: 10, unit: 'bag', ...overrides })).body.data.product;
const newSupplier = async (auth, overrides = {}) =>
  (await request(app).post('/api/suppliers').set(auth).send({ name: 'Gupta Wholesale', ...overrides })).body.data.supplier;

const order = (auth, body) => request(app).post('/api/purchases').set(auth).send(body);
const stockOf = async (id) => (await Product.findById(id).lean()).stock;
const owedTo = async (id) => (await Supplier.findById(id).lean()).balance;

// A business with one supplier and two products, one taxed at 18%.
async function setup() {
  const a = await makeBusiness('Alpha', 'a@test.com');
  const supplier = await newSupplier(a.owner);
  const rice = await newProduct(a.owner, { sku: 'RICE', name: 'Basmati Rice', taxRate: 18 });
  const dal = await newProduct(a.owner, { sku: 'DAL', name: 'Toor Dal', stock: 0 });
  return { a, supplier, rice, dal };
}

const lines = (rice, dal) => [
  { product: rice.id, quantity: 10, unitCost: 10000 },
  { product: dal.id, quantity: 5, unitCost: 8000 },
];

describe('creating a purchase order', () => {
  it('calculates every total on the server and copies product details', async () => {
    const { a, supplier, rice, dal } = await setup();
    const res = await order(a.owner, {
      supplier: supplier.id,
      items: [{ ...lines(rice, dal)[0], taxRate: 99, lineTotal: 1 }, lines(rice, dal)[1]],
      expectedDate: '2026-12-15',
      notes: 'Festival stock',
    });

    expect(res.status).toBe(201);
    const { purchase } = res.body.data;
    expect(purchase.number).toBe('PO-000001');
    expect(purchase.status).toBe('ordered');
    expect(purchase.supplier.name).toBe('Gupta Wholesale');
    // rice: 10 x 100.00 = 1000.00 + 18% = 180.00 ; dal: 5 x 80.00 = 400.00 + 0% (business default)
    expect(purchase.items[0]).toMatchObject({ name: 'Basmati Rice', sku: 'RICE', unit: 'bag', taxRate: 18, lineSubtotal: 100000, taxAmount: 18000, lineTotal: 118000 });
    expect(purchase.items[1]).toMatchObject({ taxRate: 0, lineSubtotal: 40000, taxAmount: 0, lineTotal: 40000 });
    expect(purchase).toMatchObject({ subtotal: 140000, taxTotal: 18000, total: 158000 });
    expect(purchase.expectedDate).toContain('2026-12-15');
    // Creating an order changes nothing yet.
    expect(await stockOf(rice.id)).toBe(10);
    expect(await owedTo(supplier.id)).toBe(0);
  });

  it('gives simultaneous orders different numbers', async () => {
    const { a, supplier, rice } = await setup();
    const results = await Promise.all(
      Array.from({ length: 5 }, () => order(a.owner, { supplier: supplier.id, items: [{ product: rice.id, quantity: 1, unitCost: 100 }] }))
    );
    expect(results.every((r) => r.status === 201)).toBe(true);
    const numbers = results.map((r) => r.body.data.purchase.number);
    expect(new Set(numbers).size).toBe(5);
    expect([...numbers].sort()).toEqual(['PO-000001', 'PO-000002', 'PO-000003', 'PO-000004', 'PO-000005']);
  });

  it('rejects bad input', async () => {
    const { a, supplier, rice } = await setup();
    const ok = { product: rice.id, quantity: 1, unitCost: 100 };
    expect((await order(a.owner, { supplier: supplier.id, items: [] })).status).toBe(400);
    expect((await order(a.owner, { supplier: supplier.id, items: [{ ...ok, quantity: 0 }] })).status).toBe(400);
    expect((await order(a.owner, { supplier: supplier.id, items: [{ ...ok, quantity: 1.5 }] })).status).toBe(400);
    expect((await order(a.owner, { supplier: supplier.id, items: [{ ...ok, unitCost: 10.5 }] })).status).toBe(400);
    expect((await order(a.owner, { supplier: supplier.id, items: [{ ...ok, unitCost: -1 }] })).status).toBe(400);
    expect((await order(a.owner, { supplier: supplier.id, items: [ok, ok] })).status).toBe(400); // duplicate product
    expect((await order(a.owner, { supplier: supplier.id, items: [ok], expectedDate: '2026-13-45' })).status).toBe(400);
    expect((await order(a.owner, { items: [ok] })).status).toBe(400);
  });

  it("refuses another business's supplier or product, and archived ones", async () => {
    const { a, supplier, rice } = await setup();
    const b = await makeBusiness('Beta', 'b@test.com');
    const foreignSupplier = await newSupplier(b.owner);
    const foreignProduct = await newProduct(b.owner, { sku: 'X' });
    const item = { product: rice.id, quantity: 1, unitCost: 100 };

    expect((await order(a.owner, { supplier: foreignSupplier.id, items: [item] })).status).toBe(400);
    expect((await order(a.owner, { supplier: supplier.id, items: [{ ...item, product: foreignProduct.id }] })).status).toBe(400);

    await request(app).delete(`/api/products/${rice.id}`).set(a.owner);
    expect((await order(a.owner, { supplier: supplier.id, items: [item] })).status).toBe(400);

    await request(app).delete(`/api/suppliers/${supplier.id}`).set(a.owner);
    const dal = await newProduct(a.owner, { sku: 'D2' });
    expect((await order(a.owner, { supplier: supplier.id, items: [{ ...item, product: dal.id }] })).status).toBe(400);
  });

  it('is owner-only', async () => {
    const { a, supplier, rice } = await setup();
    const body = { supplier: supplier.id, items: [{ product: rice.id, quantity: 1, unitCost: 100 }] };
    expect((await order(a.staff, body)).status).toBe(403);
    expect((await request(app).get('/api/purchases').set(a.staff)).status).toBe(403);
    expect((await order({}, body)).status).toBe(401);
  });
});

describe('editing and cancelling', () => {
  it('replaces the lines of an order that is still ordered', async () => {
    const { a, supplier, rice, dal } = await setup();
    const id = (await order(a.owner, { supplier: supplier.id, items: lines(rice, dal) })).body.data.purchase.id;

    const res = await request(app)
      .put(`/api/purchases/${id}`)
      .set(a.owner)
      .send({ supplier: supplier.id, items: [{ product: dal.id, quantity: 2, unitCost: 5000 }], notes: '' });
    expect(res.status).toBe(200);
    expect(res.body.data.purchase.items).toHaveLength(1);
    expect(res.body.data.purchase).toMatchObject({ subtotal: 10000, taxTotal: 0, total: 10000, number: 'PO-000001' });
  });

  it('cancels an order; a cancelled order cannot be edited or received', async () => {
    const { a, supplier, rice } = await setup();
    const id = (await order(a.owner, { supplier: supplier.id, items: [{ product: rice.id, quantity: 4, unitCost: 100 }] })).body.data.purchase.id;

    const cancelled = await request(app).post(`/api/purchases/${id}/cancel`).set(a.owner);
    expect(cancelled.body.data.purchase.status).toBe('cancelled');

    const edit = await request(app).put(`/api/purchases/${id}`).set(a.owner).send({ supplier: supplier.id, items: [{ product: rice.id, quantity: 1, unitCost: 1 }] });
    expect(edit.status).toBe(409);
    expect((await request(app).post(`/api/purchases/${id}/receive`).set(a.owner)).status).toBe(409);
    expect((await request(app).post(`/api/purchases/${id}/cancel`).set(a.owner)).status).toBe(409);
    expect(await stockOf(rice.id)).toBe(10);
  });
});

describe('receiving goods', () => {
  it('adds stock, writes ledger rows and raises what you owe the supplier', async () => {
    const { a, supplier, rice, dal } = await setup();
    const id = (await order(a.owner, { supplier: supplier.id, items: lines(rice, dal) })).body.data.purchase.id;

    const res = await request(app).post(`/api/purchases/${id}/receive`).set(a.owner);
    expect(res.status).toBe(200);
    expect(res.body.data.purchase.status).toBe('received');
    expect(res.body.data.purchase.receivedAt).toBeTruthy();

    expect(await stockOf(rice.id)).toBe(20); // 10 + 10
    expect(await stockOf(dal.id)).toBe(5); // 0 + 5
    expect(await owedTo(supplier.id)).toBe(158000); // order total incl. tax

    const rows = await StockMovement.find({ type: 'purchase' }).lean();
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => r.note)).toEqual(['PO-000001', 'PO-000001']);
    expect(rows.find((r) => String(r.product) === rice.id)).toMatchObject({ quantityChange: 10, stockAfter: 20 });

    // The goods show in the stock history API too.
    const history = await request(app).get('/api/stock-movements?type=purchase').set(a.owner);
    expect(history.body.data.items).toHaveLength(2);
  });

  it('refuses a second receive and cannot edit or cancel a received order', async () => {
    const { a, supplier, rice } = await setup();
    const id = (await order(a.owner, { supplier: supplier.id, items: [{ product: rice.id, quantity: 5, unitCost: 100 }] })).body.data.purchase.id;
    await request(app).post(`/api/purchases/${id}/receive`).set(a.owner);

    expect((await request(app).post(`/api/purchases/${id}/receive`).set(a.owner)).status).toBe(409);
    expect((await request(app).post(`/api/purchases/${id}/cancel`).set(a.owner)).status).toBe(409);
    expect((await request(app).put(`/api/purchases/${id}`).set(a.owner).send({ supplier: supplier.id, items: [{ product: rice.id, quantity: 1, unitCost: 1 }] })).status).toBe(409);
    expect(await stockOf(rice.id)).toBe(15);
  });

  it('adds the goods once even when Receive is clicked several times at once', async () => {
    const { a, supplier, rice } = await setup();
    const id = (await order(a.owner, { supplier: supplier.id, items: [{ product: rice.id, quantity: 5, unitCost: 100 }] })).body.data.purchase.id;

    const results = await Promise.all(Array.from({ length: 4 }, () => request(app).post(`/api/purchases/${id}/receive`).set(a.owner)));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(3);
    expect(await stockOf(rice.id)).toBe(15);
    expect(await owedTo(supplier.id)).toBe(590); // 5 x 100 = 500 plus 18% tax, added once
    expect(await StockMovement.countDocuments({ type: 'purchase' })).toBe(1);
  });
});

describe('reading and isolation', () => {
  it("never shows or changes another business's orders", async () => {
    const { a, supplier, rice } = await setup();
    const b = await makeBusiness('Beta', 'b@test.com');
    const id = (await order(a.owner, { supplier: supplier.id, items: [{ product: rice.id, quantity: 5, unitCost: 100 }] })).body.data.purchase.id;

    expect((await request(app).get('/api/purchases').set(b.owner)).body.data.items).toHaveLength(0);
    expect((await request(app).get(`/api/purchases/${id}`).set(b.owner)).status).toBe(404);
    expect((await request(app).post(`/api/purchases/${id}/receive`).set(b.owner)).status).toBe(404);
    expect((await request(app).post(`/api/purchases/${id}/cancel`).set(b.owner)).status).toBe(404);
    expect(await stockOf(rice.id)).toBe(10);
  });

  it('lists without lines, filters by status, supplier and number, and paginates', async () => {
    const { a, supplier, rice } = await setup();
    const other = await newSupplier(a.owner, { name: 'Other Supplier' });
    const item = [{ product: rice.id, quantity: 1, unitCost: 100 }];
    const one = (await order(a.owner, { supplier: supplier.id, items: item })).body.data.purchase;
    await order(a.owner, { supplier: other.id, items: item });
    await order(a.owner, { supplier: supplier.id, items: item });
    await request(app).post(`/api/purchases/${one.id}/receive`).set(a.owner);

    const all = await request(app).get('/api/purchases').set(a.owner);
    expect(all.body.data.pagination.total).toBe(3);
    expect(all.body.data.items[0]).not.toHaveProperty('items');
    expect(all.body.data.items[0].number).toBe('PO-000003'); // newest first

    expect((await request(app).get('/api/purchases?status=received').set(a.owner)).body.data.items).toHaveLength(1);
    expect((await request(app).get(`/api/purchases?supplier=${other.id}`).set(a.owner)).body.data.items).toHaveLength(1);
    expect((await request(app).get('/api/purchases?search=000002').set(a.owner)).body.data.items.map((p) => p.number)).toEqual(['PO-000002']);
    const page = await request(app).get('/api/purchases?limit=2&page=2').set(a.owner);
    expect(page.body.data.items).toHaveLength(1);
  });

  it('returns one order with its lines', async () => {
    const { a, supplier, rice, dal } = await setup();
    const id = (await order(a.owner, { supplier: supplier.id, items: lines(rice, dal) })).body.data.purchase.id;
    const res = await request(app).get(`/api/purchases/${id}`).set(a.owner);
    expect(res.body.data.purchase.items).toHaveLength(2);
    expect((await request(app).get('/api/purchases/nope').set(a.owner)).status).toBe(400);
  });
});
