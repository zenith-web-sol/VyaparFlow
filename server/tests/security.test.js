import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app.js';
import { makeLoginLimiter } from '../src/middleware/rateLimit.js';
import { env } from '../src/config/env.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';
import { makeBusiness } from './helpers/fixtures.js';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

const FAKE_ID = '64b7f0f2a1b2c3d4e5f60718';
const post = (auth, path, body) => request(app).post(path).set(auth).send(body);

// Business A owns one of everything. Business B is a different, unrelated customer of the app.
async function twoTenants() {
  const a = await makeBusiness('Alpha', 'a@test.com');
  const b = await makeBusiness('Beta', 'b@test.com');
  const product = (await post(a.owner, '/api/products', { name: 'Rice', sku: 'RICE', sellingPrice: 10000, costPrice: 7000, stock: 20, taxRate: 0 })).body.data.product;
  const customer = (await post(a.owner, '/api/customers', { name: 'Sharma Traders', openingBalance: 5000 })).body.data.customer;
  const supplier = (await post(a.owner, '/api/suppliers', { name: 'Acme Supplies' })).body.data.supplier;
  const purchase = (await post(a.owner, '/api/purchases', { supplier: supplier.id, items: [{ product: product.id, quantity: 5, unitCost: 7000 }] })).body.data.purchase;
  const order = (await post(a.owner, '/api/orders', { items: [{ product: product.id, quantity: 1 }], payInFull: true, paymentMethod: 'cash' })).body.data.order;
  const category = (await post(a.owner, '/api/categories', { name: 'Grains' })).body.data.category;
  return { a, b, product, customer, supplier, purchase, order, category };
}

describe('authentication is required everywhere', () => {
  const routes = [
    ['get', '/api/auth/me'], ['get', '/api/products'], ['get', `/api/products/${FAKE_ID}`], ['post', '/api/products'],
    ['get', '/api/categories'], ['get', '/api/customers'], ['post', '/api/customers'], ['get', '/api/suppliers'],
    ['get', '/api/purchases'], ['get', '/api/orders'], ['post', '/api/orders'], ['get', `/api/orders/${FAKE_ID}/invoice`],
    ['get', '/api/stock-movements'], ['get', '/api/dashboard'], ['get', '/api/analytics'], ['patch', '/api/business'],
    ['get', '/api/team'], ['get', '/api/activity'], ['get', '/api/notifications'], ['post', '/api/notifications/read'],
  ];
  it.each(routes)('%s %s answers 401 without a token', async (method, path) => {
    const res = await request(app)[method](path).send({});
    expect(res.status).toBe(401);
  });

  it('rejects forged, expired and wrong-kind tokens', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const userId = JSON.parse(Buffer.from(a.owner.Authorization.split('.')[1], 'base64url').toString()).sub;
    const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({ sub: userId })).toString('base64url')}.`;
    const wrongSecret = jwt.sign({}, 'a-completely-different-secret-value', { subject: userId, expiresIn: '5m' });
    const expired = jwt.sign({}, env.JWT_ACCESS_SECRET, { subject: userId, expiresIn: -10 });
    const refreshKind = jwt.sign({}, env.JWT_REFRESH_SECRET, { subject: userId, expiresIn: '5m' });
    for (const token of [none, wrongSecret, expired, refreshKind, 'garbage']) {
      const res = await request(app).get('/api/products').set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(401);
    }
  });
});

describe('one business can never reach another', () => {
  it('answers 404 for every record of another business', async () => {
    const { b, product, customer, supplier, purchase, order, category } = await twoTenants();
    const attempts = [
      ['get', `/api/products/${product.id}`], ['patch', `/api/products/${product.id}`, { name: 'Hacked' }],
      ['delete', `/api/products/${product.id}`], ['post', `/api/products/${product.id}/restore`],
      ['post', `/api/products/${product.id}/stock-adjustments`, { direction: 'in', quantity: 1, reason: 'received' }],
      ['get', `/api/products/${product.id}/stock-movements`],
      ['get', `/api/customers/${customer.id}`], ['patch', `/api/customers/${customer.id}`, { name: 'Hacked' }],
      ['post', `/api/customers/${customer.id}/payments`, { amount: 100, method: 'cash' }], ['get', `/api/customers/${customer.id}/payments`],
      ['delete', `/api/customers/${customer.id}`],
      ['get', `/api/suppliers/${supplier.id}`], ['patch', `/api/suppliers/${supplier.id}`, { name: 'Hacked' }],
      ['post', `/api/suppliers/${supplier.id}/payments`, { amount: 100, method: 'cash' }], ['get', `/api/suppliers/${supplier.id}/payments`],
      ['get', `/api/purchases/${purchase.id}`], ['post', `/api/purchases/${purchase.id}/receive`], ['post', `/api/purchases/${purchase.id}/cancel`],
      ['get', `/api/orders/${order.id}`], ['get', `/api/orders/${order.id}/invoice`], ['post', `/api/orders/${order.id}/cancel`],
      ['patch', `/api/categories/${category.id}`, { name: 'Hacked' }], ['delete', `/api/categories/${category.id}`],
    ];
    for (const [method, path, body] of attempts) {
      const res = await request(app)[method](path).set(b.owner).send(body ?? {});
      expect(res.status, `${method.toUpperCase()} ${path}`).toBe(404);
    }
  });

  it('lists never include another business\'s rows', async () => {
    const { b } = await twoTenants();
    for (const path of ['/api/products', '/api/customers', '/api/suppliers', '/api/purchases', '/api/orders', '/api/stock-movements', '/api/categories', '/api/activity']) {
      const res = await request(app).get(path).set(b.owner);
      expect(res.status, path).toBe(200);
      const rows = res.body.data.items ?? res.body.data.categories ?? res.body.data;
      expect(Array.isArray(rows) ? rows.length : 0, path).toBe(0);
    }
  });

  it('cannot use another business\'s records inside a new order or purchase', async () => {
    const { b, product, customer, supplier } = await twoTenants();
    expect((await post(b.owner, '/api/orders', { items: [{ product: product.id, quantity: 1 }], payInFull: true, paymentMethod: 'cash' })).status).toBe(400);
    const own = (await post(b.owner, '/api/products', { name: 'Own', sku: 'OWN', sellingPrice: 100, stock: 5 })).body.data.product;
    expect((await post(b.owner, '/api/orders', { customer: customer.id, items: [{ product: own.id, quantity: 1 }], amountPaid: 0 })).status).toBe(400);
    expect((await post(b.owner, '/api/purchases', { supplier: supplier.id, items: [{ product: own.id, quantity: 1, unitCost: 100 }] })).status).toBeGreaterThanOrEqual(400);
  });
});

describe('role checks', () => {
  it('staff are refused on every owner-only route', async () => {
    const { a, product, customer, order } = await twoTenants();
    const attempts = [
      ['post', '/api/products', { name: 'X1', sku: 'X1', sellingPrice: 100 }], ['patch', `/api/products/${product.id}`, { name: 'Y' }],
      ['delete', `/api/products/${product.id}`], ['post', `/api/products/${product.id}/stock-adjustments`, { direction: 'in', quantity: 1, reason: 'received' }],
      ['post', '/api/categories', { name: 'Cat' }], ['delete', `/api/customers/${customer.id}`], ['post', `/api/orders/${order.id}/cancel`],
      ['get', '/api/suppliers'], ['get', '/api/purchases'], ['get', '/api/analytics'], ['get', '/api/team'], ['post', '/api/team', {}],
      ['get', '/api/activity'], ['patch', '/api/business', { name: 'Mine now' }],
    ];
    for (const [method, path, body] of attempts) {
      const res = await request(app)[method](path).set(a.staff).send(body ?? {});
      expect(res.status, `${method.toUpperCase()} ${path}`).toBe(403);
    }
  });

  it('staff never receive cost prices, and nobody receives password data', async () => {
    const { a, product, order } = await twoTenants();
    for (const path of ['/api/products', `/api/products/${product.id}`, `/api/orders/${order.id}`, '/api/orders']) {
      const res = await request(app).get(path).set(a.staff);
      expect(res.status, path).toBe(200);
      expect(JSON.stringify(res.body), path).not.toContain('costPrice');
    }
    const staffInvoice = await request(app).get(`/api/orders/${order.id}/invoice`).set(a.staff);
    expect(staffInvoice.status).toBe(200);
    for (const path of ['/api/auth/me', '/api/team']) {
      const res = await request(app).get(path).set(a.owner);
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$2[aby]\$/);
    }
  });
});

describe('the client cannot choose fields it should not control', () => {
  it('ignores a business id sent in the body', async () => {
    const { a, b } = await twoTenants();
    const res = await post(b.owner, '/api/products', { name: 'Sneaky', sku: 'SNEAKY', sellingPrice: 100, business: a.business.id });
    expect(res.status).toBe(201);
    const id = res.body.data.product.id;
    expect((await request(app).get(`/api/products/${id}`).set(a.owner)).status).toBe(404);
    expect((await request(app).get(`/api/products/${id}`).set(b.owner)).status).toBe(200);
  });

  it('ignores balance and price fields on update and on orders', async () => {
    const { a, customer, product } = await twoTenants();
    await request(app).patch(`/api/customers/${customer.id}`).set(a.owner).send({ name: 'Renamed', balance: 0 });
    const after = (await request(app).get(`/api/customers/${customer.id}`).set(a.owner)).body.data.customer;
    expect(after.name).toBe('Renamed');
    expect(after.balance).toBe(5000);

    const res = await post(a.staff, '/api/orders', { items: [{ product: product.id, quantity: 2, unitPrice: 1 }], total: 1, subtotal: 1, payInFull: true, paymentMethod: 'cash' });
    expect(res.status).toBe(201);
    expect(res.body.data.order.total).toBe(20000);
  });
});

describe('hostile input', () => {
  it('refuses MongoDB operators in the body, query string and keys with dots', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const login = await request(app).post('/api/auth/login').send({ email: { $ne: null }, password: { $ne: null } });
    expect(login.status).toBe(400);
    expect(login.body.data?.accessToken).toBeUndefined();
    expect((await request(app).get('/api/products?search[$ne]=x').set(a.owner)).status).toBe(400);
    expect((await request(app).get('/api/products?status[$gt]=').set(a.owner)).status).toBe(400);
    expect((await post(a.owner, '/api/customers', { name: 'Okay Name', 'address.city': 'X' })).status).toBe(400);
    expect((await post(a.owner, '/api/customers', { name: 'Okay Name', notes: { $where: '1' } })).status).toBe(400);
  });

  it('treats search text literally, not as a pattern', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    await post(a.owner, '/api/products', { name: 'Rice', sku: 'RICE', sellingPrice: 100 });
    const dot = await request(app).get('/api/products').query({ search: '.' }).set(a.owner);
    expect(dot.body.data.items).toHaveLength(0);
    const evil = await request(app).get('/api/products').query({ search: '(a+)+$' }).set(a.owner);
    expect(evil.status).toBe(200);
  });

  it('answers 400 for bad JSON and bad ids, and 413 for huge bodies', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const bad = await request(app).post('/api/products').set(a.owner).set('Content-Type', 'application/json').send('{"name": ');
    expect(bad.status).toBe(400);
    expect(bad.body.message).toMatch(/JSON/);
    expect((await request(app).get('/api/products/not-an-id').set(a.owner)).status).toBe(400);
    const huge = await request(app).post('/api/products').set(a.owner).send({ name: 'x'.repeat(2_000_000) });
    expect(huge.status).toBe(413);
  });

  it('sends safe headers and does not announce the framework', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('login throttle', () => {
  const mini = express();
  mini.use(express.json());
  mini.post('/login', makeLoginLimiter({ windowMs: 60_000, limit: 2 }), (req, res) => res.status(req.body.password === 'good' ? 200 : 401).json({}));

  it('slows repeated failures for one account, not other accounts or successes', async () => {
    const attempt = (email, password) => request(mini).post('/login').send({ email, password });
    expect((await attempt('x@test.com', 'bad')).status).toBe(401);
    expect((await attempt('x@test.com', 'bad')).status).toBe(401);
    expect((await attempt('x@test.com', 'bad')).status).toBe(429);
    expect((await attempt('other@test.com', 'bad')).status).toBe(401);
    for (let i = 0; i < 5; i += 1) expect((await attempt('fine@test.com', 'good')).status).toBe(200);
  });
});
