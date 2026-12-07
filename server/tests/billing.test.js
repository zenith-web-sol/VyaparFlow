import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import Business from '../src/models/Business.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';
import { makeBusiness } from './helpers/fixtures.js';
import { signatureFor } from '../src/services/billing.service.js';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);
afterEach(() => vi.restoreAllMocks());

// Pretends to be Razorpay's "create order" endpoint and remembers what we asked for.
function mockRazorpay(id = 'order_TESTORDER01') {
  const calls = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options) => {
    const body = JSON.parse(options.body);
    calls.push({ url, body });
    return { ok: true, status: 200, json: async () => ({ id, amount: body.amount, currency: body.currency }) };
  });
  return calls;
}
const checkout = (auth, body) => request(app).post('/api/billing/checkout').set(auth).send(body);
const verify = (auth, orderId, paymentId, signature) =>
  request(app).post('/api/billing/verify').set(auth).send({ razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature });
const pay = async (auth, plan, period, orderId = 'order_TESTORDER01', paymentId = 'pay_TESTPAY0001') => {
  await checkout(auth, { plan, period });
  return verify(auth, orderId, paymentId, signatureFor(orderId, paymentId));
};

describe('billing', () => {
  it('is for the owner only and needs a login', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    expect((await request(app).get('/api/billing')).status).toBe(401);
    expect((await request(app).get('/api/billing').set(a.staff)).status).toBe(403);
    expect((await checkout(a.staff, { plan: 'growth', period: 'monthly' })).status).toBe(403);
  });

  it('starts every business on Starter and lists the plans', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const res = await request(app).get('/api/billing').set(a.owner);
    expect(res.status).toBe(200);
    expect(res.body.data.subscription.plan).toBe('starter');
    expect(res.body.data.plans.map((p) => p.id)).toEqual(['starter', 'growth', 'scale']);
    expect(res.body.data.configured).toBe(true);
  });

  it('charges the price the server knows, never one sent by the browser', async () => {
    const calls = mockRazorpay();
    const a = await makeBusiness('Alpha', 'a@test.com');
    const res = await checkout(a.owner, { plan: 'growth', period: 'monthly', amount: 1 });
    expect(res.status).toBe(201);
    expect(calls[0].body.amount).toBe(99900);
    expect(res.body.data.amount).toBe(99900);
    expect(res.body.data.keyId).toBe('rzp_test_dummykey');
    expect(res.body.data.orderId).toBe('order_TESTORDER01');

    mockRazorpay('order_TESTORDER02');
    const yearly = await checkout(a.owner, { plan: 'scale', period: 'yearly' });
    expect(yearly.body.data.amount).toBe(199900 * 12);
  });

  it('refuses the free plan and unknown plans at checkout', async () => {
    mockRazorpay();
    const a = await makeBusiness('Alpha', 'a@test.com');
    expect((await checkout(a.owner, { plan: 'starter', period: 'monthly' })).status).toBe(400);
    expect((await checkout(a.owner, { plan: 'gold', period: 'monthly' })).status).toBe(400);
    expect((await checkout(a.owner, { plan: 'growth', period: 'weekly' })).status).toBe(400);
  });

  it('does not change the plan when the signature is wrong', async () => {
    mockRazorpay();
    const a = await makeBusiness('Alpha', 'a@test.com');
    await checkout(a.owner, { plan: 'growth', period: 'monthly' });
    const res = await verify(a.owner, 'order_TESTORDER01', 'pay_TESTPAY0001', 'f'.repeat(64));
    expect(res.status).toBe(400);
    expect((await request(app).get('/api/billing').set(a.owner)).body.data.subscription.plan).toBe('starter');
  });

  it('activates the plan after a valid signature, once, and issues a receipt', async () => {
    mockRazorpay();
    const a = await makeBusiness('Alpha', 'a@test.com');
    const first = await pay(a.owner, 'growth', 'monthly');
    expect(first.status).toBe(200);
    expect(first.body.data.subscription.plan).toBe('growth');
    const end = new Date(first.body.data.subscription.currentPeriodEnd).getTime();
    expect(end).toBeGreaterThan(Date.now() + 27 * 86400000);

    // Verifying the same payment again must not add more time.
    const again = await verify(a.owner, 'order_TESTORDER01', 'pay_TESTPAY0001', signatureFor('order_TESTORDER01', 'pay_TESTPAY0001'));
    expect(again.status).toBe(200);
    expect(new Date(again.body.data.subscription.currentPeriodEnd).getTime()).toBe(end);

    const list = await request(app).get('/api/billing/payments').set(a.owner);
    expect(list.body.data.items).toHaveLength(1);
    expect(list.body.data.items[0].receiptNumber).toMatch(/^VF-\d{4}-/);

    const pdf = await request(app).get(`/api/billing/payments/${list.body.data.items[0].id}/receipt`).set(a.owner).buffer(true).parse((res, cb) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    expect(pdf.body.subarray(0, 4).toString()).toBe('%PDF');
  });

  it('keeps businesses apart: another owner cannot verify or download this payment', async () => {
    mockRazorpay();
    const a = await makeBusiness('Alpha', 'a@test.com');
    const b = await makeBusiness('Beta', 'b@test.com');
    await checkout(a.owner, { plan: 'growth', period: 'monthly' });
    const steal = await verify(b.owner, 'order_TESTORDER01', 'pay_TESTPAY0001', signatureFor('order_TESTORDER01', 'pay_TESTPAY0001'));
    expect(steal.status).toBe(404);
    expect((await request(app).get('/api/billing').set(b.owner)).body.data.subscription.plan).toBe('starter');
  });

  it('falls back to Starter when the paid period has ended', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    await Business.updateOne({ _id: a.business.id }, { subscription: { plan: 'scale', period: 'monthly', currentPeriodEnd: new Date(Date.now() - 1000) } });
    const res = await request(app).get('/api/billing').set(a.owner);
    expect(res.body.data.subscription.plan).toBe('starter');
    expect(res.body.data.subscription.expired).toBe(true);
  });

  it('enforces the staff limit of the plan', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com'); // already has 1 staff
    const add = (n) => request(app).post('/api/team').set(a.owner).send({ name: `S${n}`, email: `s${n}@test.com`, password: 'Passw0rdOK' });
    expect((await add(1)).status).toBe(201); // Starter allows 2
    const blocked = await add(2);
    expect(blocked.status).toBe(403);
    expect(blocked.body.message).toMatch(/Starter plan allows 2 staff/);
    await Business.updateOne({ _id: a.business.id }, { subscription: { plan: 'growth', period: 'monthly', currentPeriodEnd: new Date(Date.now() + 86400000) } });
    expect((await add(2)).status).toBe(201);
  });
});
