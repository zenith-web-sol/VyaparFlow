import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import ActivityLog from '../src/models/ActivityLog.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';
import { makeBusiness } from './helpers/fixtures.js';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

const product = (auth, extra = {}) =>
  request(app).post('/api/products').set(auth).send({ name: 'Rice', sku: 'RICE', sellingPrice: 10000, costPrice: 7000, stock: 10, ...extra });

describe('activity log', () => {
  it('records successful actions with the actor', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    await product(a.owner);
    const res = await request(app).get('/api/activity').set(a.owner);
    expect(res.status).toBe(200);
    const row = res.body.data.items[0];
    expect(row.action).toBe('product.created');
    expect(row.entityType).toBe('product');
    expect(row.actorName).toBe('Alpha Owner');
    expect(row.summary).toContain('Rice');
  });

  it('does not record failed requests', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    await product(a.owner);
    expect((await product(a.owner)).status).toBeGreaterThanOrEqual(400); // duplicate sku
    expect(await ActivityLog.countDocuments({ business: a.business.id })).toBe(1);
  });

  it('is owner only, filterable and tenant scoped', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const b = await makeBusiness('Beta', 'b@test.com');
    await product(a.owner);
    await request(app).post('/api/customers').set(a.owner).send({ name: 'Sharma' });
    await product(b.owner);
    expect((await request(app).get('/api/activity').set(a.staff)).status).toBe(403);
    const all = await request(app).get('/api/activity').set(a.owner);
    expect(all.body.data.items).toHaveLength(2);
    const only = await request(app).get('/api/activity?group=customer').set(a.owner);
    expect(only.body.data.items.map((r) => r.action)).toEqual(['customer.created']);
  });

  it('is append-only', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    await product(a.owner);
    const row = await ActivityLog.findOne();
    row.summary = 'changed';
    await expect(row.save()).rejects.toThrow();
  });
});
