import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';
import { makeBusiness } from './helpers/fixtures.js';
import { resetRatesCache } from '../src/services/rates.service.js';

const answer = (rates = { USD: 1, INR: 90, EUR: 0.9 }) =>
  Promise.resolve({ ok: true, status: 200, json: async () => ({ result: 'success', rates }) });

let owner;
beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(async () => {
  await clearTestDb();
  ({ owner } = await makeBusiness('Rates Co', 'rates@test.com'));
});
afterEach(() => {
  vi.restoreAllMocks();
  resetRatesCache();
});

describe('exchange rates', () => {
  it('needs a login', async () => {
    expect((await request(app).get('/api/rates')).status).toBe(401);
  });

  it('returns rates per 1 USD and caches them', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(() => answer());
    const first = await request(app).get('/api/rates').set(owner);
    expect(first.status).toBe(200);
    expect(first.body.data.base).toBe('USD');
    expect(first.body.data.rates.INR).toBe(90);
    await request(app).get('/api/rates').set(owner);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('drops nonsense values and refuses an answer without USD and INR', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => answer({ USD: 1, INR: 90, XXX: -5, ABCD: 3 }));
    const ok = await request(app).get('/api/rates').set(owner);
    expect(Object.keys(ok.body.data.rates).sort()).toEqual(['INR', 'USD']);
    resetRatesCache();
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => answer({ EUR: 0.9 }));
    expect((await request(app).get('/api/rates').set(owner)).status).toBe(503);
  });

  it('says 503 when the source is down and nothing is cached', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    expect((await request(app).get('/api/rates').set(owner)).status).toBe(503);
  });
});
