import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';
import { makeBusiness } from './helpers/fixtures.js';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

const list = (auth) => request(app).get('/api/notifications').set(auth);

async function setup() {
  const a = await makeBusiness('Alpha', 'a@test.com');
  const p = (await request(app).post('/api/products').set(a.owner).send({ name: 'Rice', sku: 'RICE', sellingPrice: 10000, costPrice: 7000, stock: 10, lowStockThreshold: 5, taxRate: 0 })).body.data.product;
  return { a, p };
}
const sell = (auth, p, quantity) =>
  request(app).post('/api/orders').set(auth).send({ items: [{ product: p.id, quantity }], payInFull: true, paymentMethod: 'cash' });

describe('notifications', () => {
  it('low stock fires once when stock crosses the alert level', async () => {
    const { a, p } = await setup();
    await sell(a.staff, p, 3); // 7 left, still fine
    await sell(a.staff, p, 3); // 4 left, crosses 5
    await sell(a.staff, p, 1); // 3 left, already low: no new alert
    const low = (await list(a.owner)).body.data.items.filter((n) => n.type === 'low_stock');
    expect(low).toHaveLength(1);
    expect(low[0].link).toBe('/app/products?low=1');
  });

  it('staff sales notify the owner only; owner sales do not', async () => {
    const { a, p } = await setup();
    await sell(a.staff, p, 1);
    expect((await list(a.owner)).body.data.items.some((n) => n.type === 'order_created')).toBe(true);
    expect((await list(a.staff)).body.data.items.some((n) => n.type === 'order_created')).toBe(false);
    await sell(a.owner, p, 1);
    expect((await list(a.owner)).body.data.items.filter((n) => n.type === 'order_created')).toHaveLength(1);
  });

  it('read state is per person', async () => {
    const { a, p } = await setup();
    await sell(a.staff, p, 6); // low stock (all) + new order (owner)
    const before = await list(a.owner);
    expect(before.body.data.unread).toBe(2);
    expect((await list(a.staff)).body.data.unread).toBe(1);
    const lowId = before.body.data.items.find((n) => n.type === 'low_stock').id;
    await request(app).post('/api/notifications/read').set(a.owner).send({ ids: [lowId] });
    expect((await list(a.owner)).body.data.unread).toBe(1);
    expect((await list(a.staff)).body.data.unread).toBe(1);
    await request(app).post('/api/notifications/read').set(a.owner).send({ all: true });
    expect((await list(a.owner)).body.data.unread).toBe(0);
  });

  it('is tenant scoped and validates the body', async () => {
    const { a, p } = await setup();
    const b = await makeBusiness('Beta', 'b@test.com');
    await sell(a.staff, p, 6);
    expect((await list(b.owner)).body.data.items).toHaveLength(0);
    expect((await request(app).post('/api/notifications/read').set(a.owner).send({})).status).toBe(400);
  });
});
