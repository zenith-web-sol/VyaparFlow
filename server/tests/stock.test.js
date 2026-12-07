import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import StockMovement from '../src/models/StockMovement.js';
import { ROLES } from '../src/constants/roles.js';
import { signAccessToken } from '../src/utils/tokens.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

async function makeBusiness(name, email) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ businessName: name, name: `${name} Owner`, email, password: 'Passw0rdOK' });
  const { business, accessToken } = res.body.data;
  const staff = await User.create({
    business: business.id,
    name: `${name} Staff`,
    email: `staff-${email}`,
    passwordHash: 'x-not-used',
    role: ROLES.STAFF,
  });
  return {
    business,
    owner: { Authorization: `Bearer ${accessToken}` },
    staff: { Authorization: `Bearer ${signAccessToken(staff._id)}` },
  };
}

const newProduct = async (auth, overrides = {}) =>
  (
    await request(app)
      .post('/api/products')
      .set(auth)
      .send({ name: 'Basmati Rice', sku: 'RICE', sellingPrice: 10000, stock: 10, unit: 'bag', ...overrides })
  ).body.data.product;

const adjust = (auth, id, body) => request(app).post(`/api/products/${id}/stock-adjustments`).set(auth).send(body);
const stockOf = async (id) => (await Product.findById(id).lean()).stock;

describe('opening stock', () => {
  it('writes an opening ledger row when a product is created with stock', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const product = await newProduct(a.owner, { stock: 25 });

    const rows = await StockMovement.find({ product: product.id }).lean();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ type: 'opening', quantityChange: 25, stockAfter: 25 });
  });

  it('writes no ledger row for a product created with zero stock', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const product = await newProduct(a.owner, { stock: 0 });
    expect(await StockMovement.countDocuments({ product: product.id })).toBe(0);
  });

  it('leaves no product behind when the SKU is a duplicate', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    await newProduct(a.owner);
    const duplicate = await request(app)
      .post('/api/products')
      .set(a.owner)
      .send({ name: 'Other', sku: 'rice', sellingPrice: 100, stock: 5 });
    expect(duplicate.status).toBe(409);
    expect(await Product.countDocuments()).toBe(1);
    expect(await StockMovement.countDocuments()).toBe(1); // only the first product's opening row
  });
});

describe('POST /api/products/:id/stock-adjustments', () => {
  it('adds stock and records who, why and the new total', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const product = await newProduct(a.owner);

    const res = await adjust(a.owner, product.id, { direction: 'in', quantity: 5, reason: 'received', note: 'Supplier truck' });
    expect(res.status).toBe(201);
    expect(res.body.data.product.stock).toBe(15);
    expect(res.body.data.movement).toMatchObject({ type: 'adjustment', quantityChange: 5, stockAfter: 15, reason: 'received', note: 'Supplier truck' });
    expect(await stockOf(product.id)).toBe(15);
  });

  it('removes stock, and can empty it exactly', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const product = await newProduct(a.owner);

    const res = await adjust(a.owner, product.id, { direction: 'out', quantity: 10, reason: 'damaged' });
    expect(res.status).toBe(201);
    expect(res.body.data.movement.quantityChange).toBe(-10);
    expect(await stockOf(product.id)).toBe(0);
  });

  it('refuses to remove more than is in stock, and changes nothing', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const product = await newProduct(a.owner);

    const res = await adjust(a.owner, product.id, { direction: 'out', quantity: 11, reason: 'lost' });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/Only 10 bag in stock/);
    expect(await stockOf(product.id)).toBe(10);
    expect(await StockMovement.countDocuments({ product: product.id })).toBe(1); // just the opening row
  });

  it('validates the input', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const { id } = await newProduct(a.owner);
    expect((await adjust(a.owner, id, { direction: 'in', quantity: 0, reason: 'received' })).status).toBe(400);
    expect((await adjust(a.owner, id, { direction: 'in', quantity: -3, reason: 'received' })).status).toBe(400);
    expect((await adjust(a.owner, id, { direction: 'in', quantity: 1.5, reason: 'received' })).status).toBe(400);
    expect((await adjust(a.owner, id, { direction: 'sideways', quantity: 1, reason: 'received' })).status).toBe(400);
    // "damaged" makes no sense when adding stock
    expect((await adjust(a.owner, id, { direction: 'in', quantity: 1, reason: 'damaged' })).status).toBe(400);
    expect((await adjust(a.owner, id, { direction: 'out', quantity: 1 })).status).toBe(400);
    expect(await stockOf(id)).toBe(10);
  });

  it('is owner-only', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const { id } = await newProduct(a.owner);
    expect((await adjust(a.staff, id, { direction: 'in', quantity: 1, reason: 'received' })).status).toBe(403);
    expect((await adjust({}, id, { direction: 'in', quantity: 1, reason: 'received' })).status).toBe(401);
    expect(await stockOf(id)).toBe(10);
  });

  it("cannot touch another business's product", async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const b = await makeBusiness('Beta', 'b@test.com');
    const { id } = await newProduct(a.owner);

    expect((await adjust(b.owner, id, { direction: 'in', quantity: 100, reason: 'received' })).status).toBe(404);
    expect((await adjust(b.owner, id, { direction: 'out', quantity: 1, reason: 'lost' })).status).toBe(404);
    expect(await stockOf(id)).toBe(10);
  });

  it('never lets stock go below zero when removals happen at the same moment', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const { id } = await newProduct(a.owner, { stock: 3 });

    // Eight people each try to take 1 unit from 3 at once.
    const results = await Promise.all(
      Array.from({ length: 8 }, () => adjust(a.owner, id, { direction: 'out', quantity: 1, reason: 'lost' }))
    );
    const succeeded = results.filter((r) => r.status === 201).length;
    const refused = results.filter((r) => r.status === 409).length;

    expect(succeeded).toBe(3);
    expect(refused).toBe(5);
    expect(await stockOf(id)).toBe(0);
    // Opening row + exactly 3 removals.
    expect(await StockMovement.countDocuments({ product: id })).toBe(4);
  });

  it('keeps the ledger consistent with the stock total', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const { id } = await newProduct(a.owner, { stock: 10 });
    await adjust(a.owner, id, { direction: 'in', quantity: 7, reason: 'received' });
    await adjust(a.owner, id, { direction: 'out', quantity: 4, reason: 'expired' });
    await adjust(a.owner, id, { direction: 'out', quantity: 2, reason: 'correction' });

    const rows = await StockMovement.find({ product: id }).sort({ createdAt: 1, _id: 1 }).lean();
    const sum = rows.reduce((total, row) => total + row.quantityChange, 0);
    expect(sum).toBe(await stockOf(id));
    expect(rows.at(-1).stockAfter).toBe(sum);
  });
});

describe('ledger rows cannot be edited', () => {
  it('refuses to save an existing movement again', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const { id } = await newProduct(a.owner);
    const row = await StockMovement.findOne({ product: id });
    row.note = 'rewriting history';
    await expect(row.save()).rejects.toThrow(/cannot be edited/);
  });
});

describe('reading stock history', () => {
  it('lists a product history newest first, for owner and staff', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const { id } = await newProduct(a.owner);
    await adjust(a.owner, id, { direction: 'in', quantity: 5, reason: 'received' });
    await adjust(a.owner, id, { direction: 'out', quantity: 2, reason: 'damaged' });

    for (const who of [a.owner, a.staff]) {
      const res = await request(app).get(`/api/products/${id}/stock-movements`).set(who);
      expect(res.status).toBe(200);
      expect(res.body.data.items.map((m) => m.quantityChange)).toEqual([-2, 5, 10]);
      expect(res.body.data.items[0].createdBy.name).toBe('Alpha Owner');
      expect(res.body.data.pagination.total).toBe(3);
    }
  });

  it('filters the business-wide history and paginates', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const one = await newProduct(a.owner, { sku: 'ONE', name: 'One' });
    const two = await newProduct(a.owner, { sku: 'TWO', name: 'Two' });
    await adjust(a.owner, one.id, { direction: 'out', quantity: 1, reason: 'lost' });
    await adjust(a.owner, two.id, { direction: 'in', quantity: 1, reason: 'received' });

    const all = await request(app).get('/api/stock-movements').set(a.owner);
    expect(all.body.data.pagination.total).toBe(4);

    const outs = await request(app).get('/api/stock-movements?direction=out').set(a.owner);
    expect(outs.body.data.items).toHaveLength(1);
    expect(outs.body.data.items[0].product.sku).toBe('ONE');

    const openings = await request(app).get('/api/stock-movements?type=opening').set(a.owner);
    expect(openings.body.data.items).toHaveLength(2);

    const forTwo = await request(app).get(`/api/stock-movements?product=${two.id}`).set(a.owner);
    expect(forTwo.body.data.items).toHaveLength(2);

    const paged = await request(app).get('/api/stock-movements?limit=3&page=2').set(a.owner);
    expect(paged.body.data.items).toHaveLength(1);
  });

  it("never shows another business's history", async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const b = await makeBusiness('Beta', 'b@test.com');
    const { id } = await newProduct(a.owner);

    const all = await request(app).get('/api/stock-movements').set(b.owner);
    expect(all.body.data.items).toHaveLength(0);

    expect((await request(app).get(`/api/products/${id}/stock-movements`).set(b.owner)).status).toBe(404);
    expect((await request(app).get(`/api/stock-movements?product=${id}`).set(b.owner)).status).toBe(404);
  });

  it('requires a login', async () => {
    expect((await request(app).get('/api/stock-movements')).status).toBe(401);
  });
});
