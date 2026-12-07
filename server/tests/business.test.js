import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import Business from '../src/models/Business.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';
import { makeBusiness } from './helpers/fixtures.js';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

const patch = (auth, body) => request(app).patch('/api/business').set(auth).send(body);

describe('business settings', () => {
  it('lets the owner update details, tax and invoice options', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const res = await patch(a.owner, {
      name: 'Alpha Traders',
      phone: '+91 98765 43210',
      email: 'Shop@Alpha.com',
      taxId: '09aaaaa0000a1z5',
      address: { line1: '12 Mandi Road', city: 'Varanasi', state: 'UP', pincode: '221001' },
      taxConfig: { label: 'GST', defaultRate: 12.5 },
      invoicePrefix: 'ab-',
      invoiceNote: 'Thank you!',
    });
    expect(res.status).toBe(200);
    const b = res.body.data.business;
    expect(b).toMatchObject({ name: 'Alpha Traders', email: 'shop@alpha.com', taxId: '09AAAAA0000A1Z5', invoicePrefix: 'AB-', invoiceNote: 'Thank you!' });
    expect(b.address).toMatchObject({ city: 'Varanasi', pincode: '221001' });
    expect(b.taxConfig).toMatchObject({ label: 'GST', defaultRate: 12.5 });

    // The login/me response carries the new details too.
    const me = await request(app).get('/api/auth/me').set(a.owner);
    expect(me.body.data.business.invoicePrefix).toBe('AB-');
  });

  it('updates one field without wiping the others, and blank clears optional ones', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    await patch(a.owner, { phone: '9876543210', address: { city: 'Varanasi', state: 'UP' } });
    const res = await patch(a.owner, { address: { city: 'Lucknow' }, phone: '' });
    expect(res.status).toBe(200);
    expect(res.body.data.business.address).toMatchObject({ city: 'Lucknow', state: 'UP' });
    expect(res.body.data.business.phone || '').toBe('');
    expect(res.body.data.business.name).toBe('Alpha');
  });

  it('changes the invoice prefix for new orders only', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const product = (await request(app).post('/api/products').set(a.owner).send({ name: 'Rice', sku: 'R', sellingPrice: 1000, stock: 5 })).body.data.product;
    const order = (body) => request(app).post('/api/orders').set(a.owner).send({ items: [{ product: product.id, quantity: 1 }], payInFull: true, paymentMethod: 'cash', ...body });
    expect((await order()).body.data.order.number).toBe('INV-000001');
    await patch(a.owner, { invoicePrefix: 'SALE' });
    expect((await order()).body.data.order.number).toBe('SALE-000002');
  });

  it('cannot change the counters, and refuses unknown fields silently', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const res = await patch(a.owner, { name: 'Alpha 2', invoiceCounter: 999, purchaseOrderCounter: 999 });
    expect(res.status).toBe(200);
    const stored = await Business.findById(a.business.id).lean();
    expect(stored.invoiceCounter).toBe(0);
    expect(stored.purchaseOrderCounter).toBe(0);
  });

  it('validates input', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    expect((await patch(a.owner, {})).status).toBe(400);
    expect((await patch(a.owner, { name: 'A' })).status).toBe(400);
    expect((await patch(a.owner, { taxId: 'NOTAGSTIN' })).status).toBe(400);
    expect((await patch(a.owner, { email: 'nope' })).status).toBe(400);
    expect((await patch(a.owner, { taxConfig: { defaultRate: 101 } })).status).toBe(400);
    expect((await patch(a.owner, { taxConfig: { defaultRate: -1 } })).status).toBe(400);
    expect((await patch(a.owner, { taxConfig: { defaultRate: 12.345 } })).status).toBe(400);
    expect((await patch(a.owner, { invoicePrefix: 'bad prefix!' })).status).toBe(400);
    expect((await patch(a.owner, { invoiceNote: 'x'.repeat(301) })).status).toBe(400);
  });

  it('is owner-only and only touches your own business', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const b = await makeBusiness('Beta', 'b@test.com');
    expect((await patch(a.staff, { name: 'Hacked' })).status).toBe(403);
    expect((await request(app).patch('/api/business').send({ name: 'No login' })).status).toBe(401);
    // A business id in the body is not accepted: Beta's change lands on Beta only.
    await patch(b.owner, { name: 'Beta Renamed', business: a.business.id, _id: a.business.id });
    expect((await Business.findById(a.business.id).lean()).name).toBe('Alpha');
    expect((await Business.findById(b.business.id).lean()).name).toBe('Beta Renamed');
  });

  it('uses the new default tax rate for products without their own rate', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    await patch(a.owner, { taxConfig: { defaultRate: 5 } });
    const product = (await request(app).post('/api/products').set(a.owner).send({ name: 'Rice', sku: 'R', sellingPrice: 10000, stock: 5 })).body.data.product;
    const res = await request(app).post('/api/orders').set(a.owner).send({ items: [{ product: product.id, quantity: 1 }], payInFull: true, paymentMethod: 'cash' });
    expect(res.body.data.order.taxTotal).toBe(500);
  });
});
