import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import Order from '../src/models/Order.js';
import Product from '../src/models/Product.js';
import StockMovement from '../src/models/StockMovement.js';
import User from '../src/models/User.js';
import { checkIntegrity } from '../src/seed/integrity.js';
import { DEMO, demoExists, removeDemo, seedDemo } from '../src/seed/seedDemo.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

describe('demo seed and integrity check', () => {
  it('creates a usable demo business whose numbers add up', async () => {
    const result = await seedDemo({ orders: 25, days: 10 });
    expect(result.stats.orders).toBeGreaterThan(10);
    expect(result.stats.products).toBeGreaterThan(30);

    const integrity = await checkIntegrity(result.businessId);
    expect(integrity.problems).toEqual([]);

    // The demo accounts can really log in, and the dates are spread over the period.
    for (const email of [DEMO.owner.email, DEMO.staff[0].email]) {
      const res = await request(app).post('/api/auth/login').send({ email, password: DEMO.password });
      expect(res.status).toBe(200);
    }
    const [oldest] = await Order.find({ business: result.businessId }).sort({ createdAt: 1 }).limit(1).lean();
    expect(Date.now() - oldest.createdAt.getTime()).toBeGreaterThan(2 * 24 * 3600 * 1000);
  }, 180_000);

  it('can be removed completely and then created again', async () => {
    await seedDemo({ orders: 5, days: 3 });
    expect(await demoExists()).toBe(true);
    expect(await removeDemo()).toBe(true);
    expect(await demoExists()).toBe(false);
    expect(await Product.countDocuments()).toBe(0);
    expect(await StockMovement.countDocuments()).toBe(0);
    expect(await User.countDocuments()).toBe(0);
    await seedDemo({ orders: 3, days: 2 });
    expect(await demoExists()).toBe(true);
  }, 180_000);

  it('the integrity check catches a tampered stock number', async () => {
    const { businessId } = await seedDemo({ orders: 5, days: 3 });
    const product = await Product.findOne({ business: businessId });
    await Product.collection.updateOne({ _id: product._id }, { $inc: { stock: 7 } });
    const integrity = await checkIntegrity(businessId);
    expect(integrity.ok).toBe(false);
    expect(integrity.problems.some((p) => p.check === 'stock-ledger')).toBe(true);
  }, 180_000);
});
