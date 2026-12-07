import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import Payment from '../src/models/Payment.js';
import Supplier from '../src/models/Supplier.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';
import { makeBusiness } from './helpers/fixtures.js';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

const body = (overrides = {}) => ({ name: 'Gupta Wholesale', phone: '98765 43210', ...overrides });
const create = (auth, overrides) => request(app).post('/api/suppliers').set(auth).send(body(overrides));
const pay = (auth, id, payload) => request(app).post(`/api/suppliers/${id}/payments`).set(auth).send(payload);

describe('suppliers', () => {
  it('creates a supplier; the opening balance is what you owe', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const res = await create(a.owner, { email: 'G@Example.com', gstin: '09aaaaa0000a1z5', openingBalance: 250000 });
    expect(res.status).toBe(201);
    expect(res.body.data.supplier).toMatchObject({ email: 'g@example.com', gstin: '09AAAAA0000A1Z5', balance: 250000, isActive: true });
  });

  it('accepts a minimal supplier and rejects bad input', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const ok = await create(a.owner);
    expect(ok.status).toBe(201);
    expect(ok.body.data.supplier.balance).toBe(0);
    expect((await create(a.owner, { phone: 'call' })).status).toBe(400);
    expect((await create(a.owner, { gstin: '123' })).status).toBe(400);
    expect((await create(a.owner, { openingBalance: 1.5 })).status).toBe(400);
  });

  it('is owner-only', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    expect((await create(a.staff)).status).toBe(403);
    expect((await request(app).get('/api/suppliers').set(a.staff)).status).toBe(403);
    expect((await create({})).status).toBe(401);
  });

  it("never shows or changes another business's suppliers", async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const b = await makeBusiness('Beta', 'b@test.com');
    const { id } = (await create(a.owner, { openingBalance: 5000 })).body.data.supplier;

    expect((await request(app).get('/api/suppliers').set(b.owner)).body.data.items).toHaveLength(0);
    expect((await request(app).get(`/api/suppliers/${id}`).set(b.owner)).status).toBe(404);
    expect((await request(app).patch(`/api/suppliers/${id}`).set(b.owner).send({ name: 'Hacked' })).status).toBe(404);
    expect((await request(app).delete(`/api/suppliers/${id}`).set(b.owner)).status).toBe(404);
    expect((await pay(b.owner, id, { amount: 100, method: 'cash' })).status).toBe(404);
    expect((await request(app).get(`/api/suppliers/${id}/payments`).set(b.owner)).status).toBe(404);
    expect((await Supplier.findById(id).lean()).balance).toBe(5000);
  });

  it('searches, filters by balance, and totals what you owe', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    await create(a.owner, { name: 'Anand Traders', openingBalance: 100000 });
    await create(a.owner, { name: 'Bansal Foods', company: 'Bansal & Sons', openingBalance: 50000 });
    await create(a.owner, { name: 'Chopra Mills' });

    const search = await request(app).get('/api/suppliers?search=bansal%20%26').set(a.owner);
    expect(search.body.data.items.map((s) => s.name)).toEqual(['Bansal Foods']);
    expect((await request(app).get('/api/suppliers?search=.*').set(a.owner)).body.data.items).toHaveLength(0);

    const owed = await request(app).get('/api/suppliers?hasBalance=true&sort=balance_desc').set(a.owner);
    expect(owed.body.data.items.map((s) => s.name)).toEqual(['Anand Traders', 'Bansal Foods']);
    expect(owed.body.data.summary).toEqual({ totalPayable: 150000, suppliersOwed: 2 });
  });

  it('updates details but never the balance; archives and restores', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const { id } = (await create(a.owner, { openingBalance: 7000 })).body.data.supplier;

    const edit = await request(app).patch(`/api/suppliers/${id}`).set(a.owner).send({ name: 'Gupta & Co', balance: 0, openingBalance: 0 });
    expect(edit.body.data.supplier).toMatchObject({ name: 'Gupta & Co', balance: 7000 });
    expect((await request(app).patch(`/api/suppliers/${id}`).set(a.owner).send({})).status).toBe(400);

    expect((await request(app).delete(`/api/suppliers/${id}`).set(a.owner)).body.data.supplier.isActive).toBe(false);
    expect((await request(app).get('/api/suppliers').set(a.owner)).body.data.items).toHaveLength(0);
    expect((await request(app).get('/api/suppliers?status=archived').set(a.owner)).body.data.items).toHaveLength(1);
    expect((await request(app).post(`/api/suppliers/${id}/restore`).set(a.owner)).body.data.supplier.isActive).toBe(true);
  });
});

describe('supplier payments', () => {
  it('lowers the balance and records the payment', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const { id } = (await create(a.owner, { openingBalance: 100000 })).body.data.supplier;

    const res = await pay(a.owner, id, { amount: 30000, method: 'upi', note: 'Part payment' });
    expect(res.status).toBe(201);
    expect(res.body.data.supplier.balance).toBe(70000);
    expect(res.body.data.payment).toMatchObject({ amount: 30000, method: 'upi', note: 'Part payment' });

    const list = await request(app).get(`/api/suppliers/${id}/payments`).set(a.owner);
    expect(list.body.data.items).toHaveLength(1);
    expect(list.body.data.items[0].createdBy.name).toBe('Alpha Owner');
  });

  it('can clear the balance exactly, but not go past it', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const { id } = (await create(a.owner, { openingBalance: 5000 })).body.data.supplier;

    const tooMuch = await pay(a.owner, id, { amount: 5001, method: 'cash' });
    expect(tooMuch.status).toBe(409);
    expect(tooMuch.body.message).toMatch(/only owe/i);

    expect((await pay(a.owner, id, { amount: 5000, method: 'cash' })).body.data.supplier.balance).toBe(0);
    const nothing = await pay(a.owner, id, { amount: 1, method: 'cash' });
    expect(nothing.status).toBe(409);
    expect(await Payment.countDocuments({ supplier: id })).toBe(1);
  });

  it('validates the payment', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const { id } = (await create(a.owner, { openingBalance: 5000 })).body.data.supplier;
    expect((await pay(a.owner, id, { amount: 0, method: 'cash' })).status).toBe(400);
    expect((await pay(a.owner, id, { amount: 10.5, method: 'cash' })).status).toBe(400);
    expect((await pay(a.owner, id, { amount: 100, method: 'bitcoin' })).status).toBe(400);
    expect((await pay(a.owner, id, { amount: 100 })).status).toBe(400);
    expect((await pay(a.staff, id, { amount: 100, method: 'cash' })).status).toBe(403);
  });

  it('never lets simultaneous payments take the balance below zero', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const { id } = (await create(a.owner, { openingBalance: 100 })).body.data.supplier;

    const results = await Promise.all(Array.from({ length: 5 }, () => pay(a.owner, id, { amount: 40, method: 'cash' })));
    expect(results.filter((r) => r.status === 201)).toHaveLength(2);
    expect(results.filter((r) => r.status === 409)).toHaveLength(3);
    expect((await Supplier.findById(id).lean()).balance).toBe(20);
    expect(await Payment.countDocuments({ supplier: id })).toBe(2);
  });

  it('keeps payments read-only', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const { id } = (await create(a.owner, { openingBalance: 100 })).body.data.supplier;
    await pay(a.owner, id, { amount: 10, method: 'cash' });
    const row = await Payment.findOne({ supplier: id });
    row.note = 'rewriting history';
    await expect(row.save()).rejects.toThrow(/cannot be edited/);
  });
});
