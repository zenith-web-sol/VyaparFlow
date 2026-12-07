import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import http from 'node:http';
import request from 'supertest';
import { io as connect } from 'socket.io-client';
import app from '../src/app.js';
import { initRealtime, closeRealtime } from '../src/realtime/realtime.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';
import { makeBusiness } from './helpers/fixtures.js';

let server;
let url;
beforeAll(async () => {
  await startTestDb();
  server = http.createServer(app);
  initRealtime(server);
  await new Promise((r) => server.listen(0, r));
  url = `http://localhost:${server.address().port}`;
});
afterAll(async () => {
  await closeRealtime();
  await new Promise((r) => server.close(r));
  await stopTestDb();
});
beforeEach(clearTestDb);

const open = (token) => connect(url, { auth: { token }, reconnection: false, transports: ['websocket'] });
const bearer = (auth) => auth.Authorization.replace('Bearer ', '');
const connected = (s) => new Promise((resolve, reject) => { s.on('connect', () => resolve(s)); s.on('connect_error', reject); });
const nextEvent = (s, ms = 1500) =>
  new Promise((resolve) => { const t = setTimeout(() => resolve(null), ms); s.once('notification', (n) => { clearTimeout(t); resolve(n); }); });

describe('realtime', () => {
  it('refuses connections without a valid token', async () => {
    await expect(connected(open(undefined))).rejects.toThrow();
    await expect(connected(open('garbage'))).rejects.toThrow();
  });

  it('delivers notifications to the right business and audience only', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const b = await makeBusiness('Beta', 'b@test.com');
    const product = (await request(app).post('/api/products').set(a.owner).send({ name: 'Rice', sku: 'R', sellingPrice: 10000, costPrice: 7000, stock: 10, lowStockThreshold: 0, taxRate: 0 })).body.data.product;
    const sockets = await Promise.all([a.owner, a.staff, b.owner].map((auth) => connected(open(bearer(auth)))));
    const [ownerA, staffA, ownerB] = sockets;
    const heard = [nextEvent(ownerA), nextEvent(staffA), nextEvent(ownerB)];

    await request(app).post('/api/orders').set(a.staff).send({ items: [{ product: product.id, quantity: 1 }], payInFull: true, paymentMethod: 'cash' });

    const [toOwnerA, toStaffA, toOwnerB] = await Promise.all(heard);
    expect(toOwnerA?.type).toBe('order_created');
    expect(toStaffA).toBeNull(); // owner-audience event
    expect(toOwnerB).toBeNull(); // other business
    sockets.forEach((s) => s.close());
  });

  it('disconnects a staff member who is deactivated', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const created = await request(app).post('/api/team').set(a.owner).send({ name: 'Ravi', email: 'ravi@test.com', password: 'Passw0rdOK' });
    const login = await request(app).post('/api/auth/login').send({ email: 'ravi@test.com', password: 'Passw0rdOK' });
    const s = await connected(open(login.body.data.accessToken));
    const closed = new Promise((r) => s.on('disconnect', r));
    await request(app).post(`/api/team/${created.body.data.member.id}/deactivate`).set(a.owner);
    await closed;
    expect(s.connected).toBe(false);
    await expect(connected(open(login.body.data.accessToken))).rejects.toThrow();
  });
});
