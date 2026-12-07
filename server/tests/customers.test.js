import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';
import { makeBusiness } from './helpers/fixtures.js';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

const body = (overrides = {}) => ({ name: 'Ramesh Kirana Store', phone: '98765 43210', ...overrides });
const create = (auth, overrides) => request(app).post('/api/customers').set(auth).send(body(overrides));

describe('POST /api/customers', () => {
  it('creates a customer; the opening balance becomes the balance', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const res = await create(a.owner, {
      company: 'Ramesh & Sons',
      email: 'Ramesh@Example.com',
      gstin: '22aaaaa0000a1z5',
      address: { city: 'Varanasi', state: 'Uttar Pradesh' },
      creditLimit: 5000000,
      openingBalance: 125050,
    });

    expect(res.status).toBe(201);
    const { customer } = res.body.data;
    expect(customer).toMatchObject({
      name: 'Ramesh Kirana Store',
      email: 'ramesh@example.com',
      gstin: '22AAAAA0000A1Z5',
      creditLimit: 5000000,
      balance: 125050,
      isActive: true,
      business: a.business.id,
    });
    expect(customer.address.city).toBe('Varanasi');
  });

  it('accepts blank optional fields (an untouched form)', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const res = await create(a.owner, { company: '', email: '', gstin: '', notes: '', address: { line1: '', city: '' } });
    expect(res.status).toBe(201);
    expect(res.body.data.customer.balance).toBe(0);
    expect(res.body.data.customer.creditLimit).toBeNull();
  });

  it('rejects bad phone, email, GSTIN and fractional money', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    expect((await create(a.owner, { phone: 'call me' })).status).toBe(400);
    expect((await create(a.owner, { email: 'not-an-email' })).status).toBe(400);
    expect((await create(a.owner, { gstin: '12345' })).status).toBe(400);
    expect((await create(a.owner, { openingBalance: 10.5 })).status).toBe(400);
    expect((await create(a.owner, { creditLimit: -1 })).status).toBe(400);
    expect((await create(a.owner, { name: 'x' })).status).toBe(400);
  });

  it('lets staff add a customer, but not set money limits', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    expect((await create(a.staff)).status).toBe(201);
    expect((await create(a.staff, { creditLimit: 100000 })).status).toBe(403);
    expect((await create(a.staff, { openingBalance: 100000 })).status).toBe(403);
  });

  it('ignores a business id or balance sent in the body', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const b = await makeBusiness('Beta', 'b@test.com');
    const res = await create(a.owner, { business: b.business.id, balance: 999999 });
    expect(res.body.data.customer.business).toBe(a.business.id);
    expect(res.body.data.customer.balance).toBe(0);
  });

  it('requires a login', async () => {
    expect((await create({})).status).toBe(401);
  });
});

describe('reading and isolation', () => {
  it("never shows or changes another business's customers", async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const b = await makeBusiness('Beta', 'b@test.com');
    const { id } = (await create(a.owner)).body.data.customer;

    expect((await request(app).get('/api/customers').set(b.owner)).body.data.items).toHaveLength(0);
    expect((await request(app).get(`/api/customers/${id}`).set(b.owner)).status).toBe(404);
    expect((await request(app).patch(`/api/customers/${id}`).set(b.owner).send({ name: 'Hacked' })).status).toBe(404);
    expect((await request(app).delete(`/api/customers/${id}`).set(b.owner)).status).toBe(404);
    expect((await request(app).get(`/api/customers/${id}`).set(a.owner)).body.data.customer.name).toBe('Ramesh Kirana Store');
  });

  it('answers 400 for a malformed id', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    expect((await request(app).get('/api/customers/nope').set(a.owner)).status).toBe(400);
  });
});

describe('GET /api/customers', () => {
  async function seed() {
    const a = await makeBusiness('Alpha', 'a@test.com');
    await create(a.owner, { name: 'Anita Stores', phone: '9000000001', openingBalance: 50000 });
    await create(a.owner, { name: 'Bharat Traders', company: 'Bharat & Co', phone: '9000000002', openingBalance: 250000 });
    await create(a.owner, { name: 'Chandan Mart', phone: '9000000003' });
    return a;
  }

  it('searches name, company and phone, ignoring case, and treats text literally', async () => {
    const a = await seed();
    const get = (q) => request(app).get(`/api/customers?search=${encodeURIComponent(q)}`).set(a.owner);
    expect((await get('anita')).body.data.items.map((c) => c.name)).toEqual(['Anita Stores']);
    expect((await get('bharat & co')).body.data.items).toHaveLength(1);
    expect((await get('0002')).body.data.items.map((c) => c.name)).toEqual(['Bharat Traders']);
    expect((await get('.*')).body.data.items).toHaveLength(0);
  });

  it('filters by balance, sorts by balance and paginates', async () => {
    const a = await seed();
    const owing = await request(app).get('/api/customers?hasBalance=true&sort=balance_desc').set(a.owner);
    expect(owing.body.data.items.map((c) => c.name)).toEqual(['Bharat Traders', 'Anita Stores']);

    const clear = await request(app).get('/api/customers?hasBalance=false').set(a.owner);
    expect(clear.body.data.items.map((c) => c.name)).toEqual(['Chandan Mart']);

    const page = await request(app).get('/api/customers?limit=2&page=2').set(a.owner);
    expect(page.body.data.items).toHaveLength(1);
    expect(page.body.data.pagination).toEqual({ page: 2, limit: 2, total: 3, pages: 2 });
  });

  it('reports the total owed across active customers, whatever the filters', async () => {
    const a = await seed();
    const res = await request(app).get('/api/customers?search=chandan').set(a.owner);
    expect(res.body.data.summary).toEqual({ totalOutstanding: 300000, customersOwing: 2 });
  });

  it('rejects an oversized page limit', async () => {
    const a = await seed();
    expect((await request(app).get('/api/customers?limit=1000').set(a.owner)).status).toBe(400);
  });
});

describe('updating and archiving', () => {
  it('updates details but never the balance', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const { id } = (await create(a.owner, { openingBalance: 50000 })).body.data.customer;

    const res = await request(app)
      .patch(`/api/customers/${id}`)
      .set(a.owner)
      .send({ name: 'Ramesh Wholesale', balance: 0, openingBalance: 0, creditLimit: null });
    expect(res.status).toBe(200);
    expect(res.body.data.customer.name).toBe('Ramesh Wholesale');
    expect(res.body.data.customer.balance).toBe(50000);
  });

  it('lets staff edit details but not the credit limit; rejects an empty update', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const { id } = (await create(a.owner)).body.data.customer;
    expect((await request(app).patch(`/api/customers/${id}`).set(a.staff).send({ phone: '9111111111' })).status).toBe(200);
    expect((await request(app).patch(`/api/customers/${id}`).set(a.staff).send({ creditLimit: 1 })).status).toBe(403);
    expect((await request(app).patch(`/api/customers/${id}`).set(a.owner).send({})).status).toBe(400);
  });

  it('archives (owner only), hides archived by default, and restores', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const { id } = (await create(a.owner)).body.data.customer;

    expect((await request(app).delete(`/api/customers/${id}`).set(a.staff)).status).toBe(403);
    const archived = await request(app).delete(`/api/customers/${id}`).set(a.owner);
    expect(archived.body.data.customer.isActive).toBe(false);

    expect((await request(app).get('/api/customers').set(a.owner)).body.data.items).toHaveLength(0);
    expect((await request(app).get('/api/customers?status=archived').set(a.owner)).body.data.items).toHaveLength(1);

    const restored = await request(app).post(`/api/customers/${id}/restore`).set(a.owner);
    expect(restored.body.data.customer.isActive).toBe(true);
  });
});
