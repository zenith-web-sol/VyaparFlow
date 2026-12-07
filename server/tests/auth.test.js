import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Business from '../src/models/Business.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

const validBody = (overrides = {}) => ({
  businessName: 'Sharma Traders',
  name: 'Ravi Sharma',
  email: 'ravi@example.com',
  password: 'Passw0rdOK',
  ...overrides,
});

const register = (overrides) => request(app).post('/api/auth/register').send(validBody(overrides));
const login = (email, password) => request(app).post('/api/auth/login').send({ email, password });

// "vf_refresh=abc; Path=/api/auth; HttpOnly" -> "vf_refresh=abc"
const cookieFrom = (res) => {
  const raw = (res.headers['set-cookie'] || []).find((c) => c.startsWith('vf_refresh='));
  return raw ? raw.split(';')[0] : null;
};

describe('POST /api/auth/register', () => {
  it('creates a business and an owner, returns an access token and a secure cookie', async () => {
    const res = await register();

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    const { user, business, accessToken } = res.body.data;
    expect(user.role).toBe('owner');
    expect(user.email).toBe('ravi@example.com');
    expect(user.business).toBe(business.id);
    expect(business.name).toBe('Sharma Traders');
    expect(business.currency).toBe('INR');
    expect(accessToken).toBeTruthy();

    const rawCookie = res.headers['set-cookie'].find((c) => c.startsWith('vf_refresh='));
    expect(rawCookie).toMatch(/HttpOnly/i);
    // The refresh token must never appear in the JSON body.
    expect(JSON.stringify(res.body)).not.toContain(cookieFrom(res).split('=')[1]);
  });

  it('never exposes the password or its hash', async () => {
    const res = await register();
    const text = JSON.stringify(res.body);
    expect(text).not.toContain('passwordHash');
    expect(text).not.toContain('Passw0rdOK');
    const stored = await User.findOne({ email: 'ravi@example.com' }).select('+passwordHash');
    expect(stored.passwordHash).not.toBe('Passw0rdOK');
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it('ignores client-supplied role and business (no privilege or tenant injection)', async () => {
    const forgedBusinessId = '507f1f77bcf86cd799439011';
    const res = await register({ role: 'staff', business: forgedBusinessId, isActive: false });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('owner');
    expect(res.body.data.user.business).not.toBe(forgedBusinessId);
    expect(res.body.data.user.isActive).toBe(true);
  });

  it('rejects a duplicate email (case-insensitive) with 409 and creates no extra business', async () => {
    await register();
    const res = await register({ email: 'RAVI@Example.com', businessName: 'Another Co' });

    expect(res.status).toBe(409);
    expect(await Business.countDocuments()).toBe(1);
  });

  it('rejects weak or invalid input with field-level details', async () => {
    const res = await register({ password: 'short', email: 'not-an-email' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    const fields = res.body.details.map((d) => d.field);
    expect(fields).toContain('password');
    expect(fields).toContain('email');
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await register();
  });

  it('logs in with correct credentials (email is case-insensitive)', async () => {
    const res = await login('RAVI@example.com', 'Passw0rdOK');
    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(cookieFrom(res)).toBeTruthy();
  });

  it('gives the same generic error for a wrong password and an unknown email', async () => {
    const wrongPassword = await login('ravi@example.com', 'WrongPass1');
    const unknownEmail = await login('nobody@example.com', 'Passw0rdOK');

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.message).toBe(unknownEmail.body.message);
  });

  it('blocks a deactivated user even with the right password', async () => {
    await User.updateOne({ email: 'ravi@example.com' }, { isActive: false });
    const res = await login('ravi@example.com', 'Passw0rdOK');
    expect(res.status).toBe(403);
  });
});

describe('GET /api/auth/me and token checks', () => {
  it('requires a token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('rejects garbage and expired tokens', async () => {
    const reg = await register();
    const expired = jwt.sign({}, process.env.JWT_ACCESS_SECRET, {
      subject: reg.body.data.user.id,
      expiresIn: -10,
    });

    const garbage = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not.a.token');
    const old = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${expired}`);
    expect(garbage.status).toBe(401);
    expect(old.status).toBe(401);
  });

  it('rejects a token signed with the wrong secret', async () => {
    const reg = await register();
    const forged = jwt.sign({}, 'some-other-secret-value-123456', { subject: reg.body.data.user.id });
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${forged}`);
    expect(res.status).toBe(401);
  });

  it('returns the caller\'s own profile and business', async () => {
    const reg = await register();
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.body.data.accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe('ravi@example.com');
    expect(res.body.data.business.name).toBe('Sharma Traders');
  });

  it('keeps tenants isolated: each token only ever sees its own business', async () => {
    const a = await register();
    const b = await register({ email: 'meena@example.com', businessName: 'Gupta Wholesale', name: 'Meena Gupta' });

    const meA = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${a.body.data.accessToken}`);
    const meB = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${b.body.data.accessToken}`);

    expect(meA.body.data.business.name).toBe('Sharma Traders');
    expect(meB.body.data.business.name).toBe('Gupta Wholesale');
    expect(meA.body.data.business.id).not.toBe(meB.body.data.business.id);
  });

  it('cuts off access immediately when a user is deactivated', async () => {
    const reg = await register();
    await User.updateOne({ email: 'ravi@example.com' }, { isActive: false });
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.body.data.accessToken}`);
    expect(res.status).toBe(401);
  });
});

describe('refresh tokens', () => {
  it('rotates the refresh token and issues a new access token', async () => {
    const reg = await register();
    const cookie1 = cookieFrom(reg);

    const res = await request(app).post('/api/auth/refresh').set('Cookie', cookie1);
    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.user.email).toBe('ravi@example.com');
    const cookie2 = cookieFrom(res);
    expect(cookie2).toBeTruthy();
    expect(cookie2).not.toBe(cookie1);
  });

  it('fails without a cookie', async () => {
    const res = await request(app).post('/api/auth/refresh');
    expect(res.status).toBe(401);
  });

  it('detects reuse of an old token and revokes every session of that user', async () => {
    const reg = await register();
    const cookie1 = cookieFrom(reg);

    const refreshed = await request(app).post('/api/auth/refresh').set('Cookie', cookie1);
    const cookie2 = cookieFrom(refreshed);

    // Replaying the already-used token looks like theft...
    const replay = await request(app).post('/api/auth/refresh').set('Cookie', cookie1);
    expect(replay.status).toBe(401);

    // ...so even the newest legitimate token is now dead: the user must log in again.
    const afterReplay = await request(app).post('/api/auth/refresh').set('Cookie', cookie2);
    expect(afterReplay.status).toBe(401);
  });

  it('logout revokes the session and clears the cookie', async () => {
    const reg = await register();
    const cookie = cookieFrom(reg);

    const out = await request(app).post('/api/auth/logout').set('Cookie', cookie);
    expect(out.status).toBe(200);
    expect(cookieFrom(out)).toBe('vf_refresh='); // cleared

    const res = await request(app).post('/api/auth/refresh').set('Cookie', cookie);
    expect(res.status).toBe(401);
  });

  it('logout without a cookie is harmless', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(200);
  });
});
