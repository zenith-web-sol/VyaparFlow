import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { queryPlans, stagesOf } from '../src/seed/perfCheck.js';
import { startTestDb, stopTestDb } from './helpers/db.js';
import { makeBusiness } from './helpers/fixtures.js';

let business;
beforeAll(async () => {
  await startTestDb();
  // Make the database's indexes match the current schema exactly (adds new ones, removes stale ones).
  for (const Model of Object.values(mongoose.models)) await Model.syncIndexes();
  const a = await makeBusiness('Alpha', 'a@test.com');
  business = new mongoose.Types.ObjectId(a.business.id);
  const product = (await request(app).post('/api/products').set(a.owner).send({ name: 'Rice', sku: 'RICE', sellingPrice: 10000, costPrice: 7000, stock: 20, taxRate: 0 })).body.data.product;
  await request(app).post('/api/customers').set(a.owner).send({ name: 'Sharma Traders', openingBalance: 5000 });
  await request(app).post('/api/orders').set(a.owner).send({ items: [{ product: product.id, quantity: 1 }], payInFull: true, paymentMethod: 'cash' });
});
afterAll(stopTestDb);

// Each busy list screen must be answered through an index, never by reading every
// document of the collection. (Table sizes here are tiny; what matters is the plan.)
describe('query plans', () => {
  it('never scan a whole collection', async () => {
    for (const plan of queryPlans(business)) {
      const result = await plan.explain();
      const stages = stagesOf(result.queryPlanner.winningPlan);
      expect(stages, plan.name).not.toContain('COLLSCAN');
    }
  });

  it('serve every sorted list from an index (no sorting in memory)', async () => {
    for (const plan of queryPlans(business).filter((p) => p.sorted)) {
      const result = await plan.explain();
      expect(stagesOf(result.queryPlanner.winningPlan), plan.name).not.toContain('SORT');
    }
  });
});
