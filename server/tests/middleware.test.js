import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import request from 'supertest';
import Business from '../src/models/Business.js';
import User from '../src/models/User.js';
import { ROLES } from '../src/constants/roles.js';
import { protect, authorize } from '../src/middleware/auth.js';
import { makeLimiter } from '../src/middleware/rateLimit.js';
import { errorHandler } from '../src/middleware/error.js';
import { signAccessToken } from '../src/utils/tokens.js';
import { startTestDb, stopTestDb } from './helpers/db.js';

// A tiny app that exists only to exercise the middleware in isolation.
const mini = express();
mini.get('/any-user', protect, (req, res) => res.json({ ok: true, business: String(req.user.business) }));
mini.get('/owner-only', protect, authorize(ROLES.OWNER), (req, res) => res.json({ ok: true }));
mini.use(errorHandler);

let business;
let owner;
let staff;

beforeAll(async () => {
  await startTestDb();
  business = await Business.create({ name: 'Test Co' });
  const base = { business: business._id, passwordHash: 'x-not-used' };
  owner = await User.create({ ...base, name: 'Olive Owner', email: 'owner@test.com', role: ROLES.OWNER });
  staff = await User.create({ ...base, name: 'Sam Staff', email: 'staff@test.com', role: ROLES.STAFF });
});
afterAll(stopTestDb);

const asUser = (user) => ({ Authorization: `Bearer ${signAccessToken(user._id)}` });

describe('authorize (role-based access control)', () => {
  it('lets the owner into an owner-only route', async () => {
    const res = await request(mini).get('/owner-only').set(asUser(owner));
    expect(res.status).toBe(200);
  });

  it('blocks staff from an owner-only route with 403', async () => {
    const res = await request(mini).get('/owner-only').set(asUser(staff));
    expect(res.status).toBe(403);
  });

  it('lets both roles into a route that only needs a login', async () => {
    const asOwner = await request(mini).get('/any-user').set(asUser(owner));
    const asStaff = await request(mini).get('/any-user').set(asUser(staff));
    expect(asOwner.status).toBe(200);
    expect(asStaff.status).toBe(200);
  });

  it('takes the business from the database, never from the request', async () => {
    const res = await request(mini)
      .get('/any-user?business=507f1f77bcf86cd799439011')
      .set(asUser(owner))
      .set('X-Business-Id', '507f1f77bcf86cd799439011');
    expect(res.body.business).toBe(String(business._id));
  });

  it('applies a role change immediately (staff promoted to owner)', async () => {
    await User.updateOne({ _id: staff._id }, { role: ROLES.OWNER });
    const res = await request(mini).get('/owner-only').set(asUser(staff));
    expect(res.status).toBe(200);
    await User.updateOne({ _id: staff._id }, { role: ROLES.STAFF });
  });

  it('rejects requests with no token', async () => {
    const res = await request(mini).get('/owner-only');
    expect(res.status).toBe(401);
  });
});

describe('rate limiter', () => {
  it('returns 429 with the standard error shape once the limit is exceeded', async () => {
    const limited = express();
    limited.use(makeLimiter({ windowMs: 60_000, limit: 2, message: 'Too many attempts' }));
    limited.get('/', (req, res) => res.json({ ok: true }));

    expect((await request(limited).get('/')).status).toBe(200);
    expect((await request(limited).get('/')).status).toBe(200);
    const blocked = await request(limited).get('/');
    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({ success: false, message: 'Too many attempts' });
  });
});
