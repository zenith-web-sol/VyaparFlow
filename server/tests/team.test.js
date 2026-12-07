import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import RefreshSession from '../src/models/RefreshSession.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';
import { makeBusiness } from './helpers/fixtures.js';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

const add = (auth, body = {}) =>
  request(app).post('/api/team').set(auth).send({ name: 'Ravi', email: 'ravi@test.com', password: 'Passw0rdOK', ...body });
const login = (email, password) => request(app).post('/api/auth/login').send({ email, password });

describe('team management', () => {
  it('owner creates staff who can log in; role is always staff', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const res = await add(a.owner, { role: 'owner' });
    expect(res.status).toBe(201);
    expect(res.body.data.member.role).toBe('staff');
    expect(res.body.data.member.passwordHash).toBeUndefined();
    const ok = await login('ravi@test.com', 'Passw0rdOK');
    expect(ok.status).toBe(200);
    expect(ok.body.data.user.role).toBe('staff');
  });

  it('is owner only', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    expect((await add(a.staff)).status).toBe(403);
    expect((await request(app).get('/api/team').set(a.staff)).status).toBe(403);
  });

  it('rejects a duplicate email with 409', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    await add(a.owner);
    expect((await add(a.owner)).status).toBe(409);
  });

  it('deactivating blocks login and API access and revokes sessions', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const id = (await add(a.owner)).body.data.member.id;
    const session = await login('ravi@test.com', 'Passw0rdOK');
    const headers = { Authorization: `Bearer ${session.body.data.accessToken}` };
    expect((await request(app).get('/api/products').set(headers)).status).toBe(200);

    expect((await request(app).post(`/api/team/${id}/deactivate`).set(a.owner)).status).toBe(200);
    expect((await request(app).get('/api/products').set(headers)).status).toBe(401);
    expect((await login('ravi@test.com', 'Passw0rdOK')).status).toBeGreaterThanOrEqual(400);
    expect(await RefreshSession.countDocuments({ user: id, revokedAt: null })).toBe(0);

    await request(app).post(`/api/team/${id}/activate`).set(a.owner);
    expect((await login('ravi@test.com', 'Passw0rdOK')).status).toBe(200);
  });

  it('reset password changes the login', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const id = (await add(a.owner)).body.data.member.id;
    const res = await request(app).post(`/api/team/${id}/reset-password`).set(a.owner).send({ password: 'NewPassw0rd9' });
    expect(res.status).toBe(200);
    expect((await login('ravi@test.com', 'Passw0rdOK')).status).toBeGreaterThanOrEqual(400);
    expect((await login('ravi@test.com', 'NewPassw0rd9')).status).toBe(200);
  });

  it('cannot manage the owner or another business', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const b = await makeBusiness('Beta', 'b@test.com');
    const owner = await User.findOne({ email: 'a@test.com' });
    expect((await request(app).post(`/api/team/${owner.id}/deactivate`).set(a.owner)).status).toBe(404);
    const id = (await add(b.owner)).body.data.member.id;
    expect((await request(app).post(`/api/team/${id}/deactivate`).set(a.owner)).status).toBe(404);
    const list = await request(app).get('/api/team').set(a.owner);
    expect(list.body.data.items.map((m) => m.email)).not.toContain('ravi@test.com');
  });
});
