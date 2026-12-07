import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import { ROLES } from '../src/constants/roles.js';
import { signAccessToken } from '../src/utils/tokens.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

// ---- helpers ---------------------------------------------------------------

async function makeBusiness(name, email) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ businessName: name, name: `${name} Owner`, email, password: 'Passw0rdOK' });
  const { user, business, accessToken } = res.body.data;
  const staff = await User.create({
    business: business.id,
    name: `${name} Staff`,
    email: `staff-${email}`,
    passwordHash: 'x-not-used',
    role: ROLES.STAFF,
  });
  return {
    business,
    owner: { Authorization: `Bearer ${accessToken}` },
    staff: { Authorization: `Bearer ${signAccessToken(staff._id)}` },
    ownerId: user.id,
  };
}

const productBody = (overrides = {}) => ({
  name: 'Basmati Rice 25kg',
  sku: 'rice-25',
  sellingPrice: 245000,
  costPrice: 210000,
  stock: 40,
  lowStockThreshold: 10,
  unit: 'bag',
  ...overrides,
});

const createProduct = (auth, overrides) => request(app).post('/api/products').set(auth).send(productBody(overrides));
const createCategory = (auth, name) => request(app).post('/api/categories').set(auth).send({ name });

// A valid 1x1 PNG.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64'
);

// ---- categories ------------------------------------------------------------

describe('categories', () => {
  it('owner can add a category; names are unique per business, ignoring case', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const b = await makeBusiness('Beta', 'b@test.com');

    expect((await createCategory(a.owner, 'Rice')).status).toBe(201);
    const duplicate = await createCategory(a.owner, 'rice');
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.message).toMatch(/already have a category/i);

    // The other business may use the same name.
    expect((await createCategory(b.owner, 'Rice')).status).toBe(201);
  });

  it('staff can read categories but not change them', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    await createCategory(a.owner, 'Rice');

    const list = await request(app).get('/api/categories').set(a.staff);
    expect(list.status).toBe(200);
    expect(list.body.data.items).toHaveLength(1);

    expect((await createCategory(a.staff, 'Pulses')).status).toBe(403);
  });

  it('only lists and edits categories of your own business', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const b = await makeBusiness('Beta', 'b@test.com');
    const created = await createCategory(a.owner, 'Rice');
    const id = created.body.data.category.id;

    const list = await request(app).get('/api/categories').set(b.owner);
    expect(list.body.data.items).toHaveLength(0);

    expect((await request(app).patch(`/api/categories/${id}`).set(b.owner).send({ name: 'Hacked' })).status).toBe(404);
    expect((await request(app).delete(`/api/categories/${id}`).set(b.owner)).status).toBe(404);
  });

  it('cannot delete a category that products use, and shows product counts', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const category = (await createCategory(a.owner, 'Rice')).body.data.category;
    await createProduct(a.owner, { category: category.id });

    const list = await request(app).get('/api/categories').set(a.owner);
    expect(list.body.data.items[0].productCount).toBe(1);

    const blocked = await request(app).delete(`/api/categories/${category.id}`).set(a.owner);
    expect(blocked.status).toBe(409);

    const empty = (await createCategory(a.owner, 'Pulses')).body.data.category;
    expect((await request(app).delete(`/api/categories/${empty.id}`).set(a.owner)).status).toBe(200);
  });

  it('requires a login', async () => {
    expect((await request(app).get('/api/categories')).status).toBe(401);
  });
});

// ---- products: create and validate ------------------------------------------

describe('POST /api/products', () => {
  it('creates a product with integer paise, an upper-case SKU and opening stock', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const res = await createProduct(a.owner);

    expect(res.status).toBe(201);
    const { product } = res.body.data;
    expect(product.sku).toBe('RICE-25');
    expect(product.sellingPrice).toBe(245000);
    expect(product.costPrice).toBe(210000);
    expect(product.stock).toBe(40);
    expect(product.isActive).toBe(true);
    expect(product.business).toBe(a.business.id);
  });

  it('ignores a business id sent in the body (tenant comes from the login)', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const b = await makeBusiness('Beta', 'b@test.com');
    const res = await createProduct(a.owner, { business: b.business.id });
    expect(res.body.data.product.business).toBe(a.business.id);
  });

  it('rejects fractional paise, negative numbers and a missing price', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    expect((await createProduct(a.owner, { sellingPrice: 120.5 })).status).toBe(400);
    expect((await createProduct(a.owner, { sellingPrice: -1 })).status).toBe(400);
    expect((await createProduct(a.owner, { stock: -5 })).status).toBe(400);
    expect((await createProduct(a.owner, { sellingPrice: undefined })).status).toBe(400);
    expect((await createProduct(a.owner, { sku: 'bad sku!' })).status).toBe(400);
  });

  it('rejects a duplicate SKU in the same business but allows it in another', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const b = await makeBusiness('Beta', 'b@test.com');
    expect((await createProduct(a.owner)).status).toBe(201);

    const duplicate = await createProduct(a.owner, { sku: 'RICE-25' });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.details[0].field).toBe('sku');

    expect((await createProduct(b.owner)).status).toBe(201);
  });

  it("rejects a category that belongs to another business", async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const b = await makeBusiness('Beta', 'b@test.com');
    const foreign = (await createCategory(b.owner, 'Secret')).body.data.category;

    const res = await createProduct(a.owner, { category: foreign.id });
    expect(res.status).toBe(400);
  });

  it('is owner-only', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    expect((await createProduct(a.staff)).status).toBe(403);
    expect((await createProduct({})).status).toBe(401);
  });
});

// ---- products: read, tenant isolation, cost visibility -------------------------

describe('reading products', () => {
  it("never shows or changes another business's products", async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const b = await makeBusiness('Beta', 'b@test.com');
    const id = (await createProduct(a.owner)).body.data.product.id;

    const list = await request(app).get('/api/products').set(b.owner);
    expect(list.body.data.items).toHaveLength(0);

    expect((await request(app).get(`/api/products/${id}`).set(b.owner)).status).toBe(404);
    expect((await request(app).patch(`/api/products/${id}`).set(b.owner).send({ name: 'Hacked' })).status).toBe(404);
    expect((await request(app).delete(`/api/products/${id}`).set(b.owner)).status).toBe(404);
    expect((await request(app).post(`/api/products/${id}/image`).set(b.owner).attach('image', PNG, 'x.png')).status).toBe(404);

    // And Alpha's product is untouched.
    const still = await request(app).get(`/api/products/${id}`).set(a.owner);
    expect(still.body.data.product.name).toBe('Basmati Rice 25kg');
  });

  it('hides cost price from staff but not from the owner', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const id = (await createProduct(a.owner)).body.data.product.id;

    const asStaff = await request(app).get(`/api/products/${id}`).set(a.staff);
    expect(asStaff.status).toBe(200);
    expect(asStaff.body.data.product).not.toHaveProperty('costPrice');
    expect(asStaff.body.data.product.sellingPrice).toBe(245000);

    const staffList = await request(app).get('/api/products').set(a.staff);
    expect(staffList.body.data.items[0]).not.toHaveProperty('costPrice');

    const asOwner = await request(app).get(`/api/products/${id}`).set(a.owner);
    expect(asOwner.body.data.product.costPrice).toBe(210000);
  });

  it('answers 400 for a malformed id', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    expect((await request(app).get('/api/products/not-an-id').set(a.owner)).status).toBe(400);
  });
});

describe('GET /api/products filters', () => {
  async function seed() {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const rice = (await createCategory(a.owner, 'Rice')).body.data.category;
    await createProduct(a.owner, { name: 'Basmati Rice', sku: 'R-1', category: rice.id, stock: 50, lowStockThreshold: 10 });
    await createProduct(a.owner, { name: 'Sona Masoori', sku: 'R-2', category: rice.id, stock: 3, lowStockThreshold: 10 });
    await createProduct(a.owner, { name: 'Toor Dal', sku: 'D-1', stock: 0, lowStockThreshold: 5, sellingPrice: 9000 });
    return { a, rice };
  }

  it('searches by name or SKU, ignoring case', async () => {
    const { a } = await seed();
    const byName = await request(app).get('/api/products?search=masoori').set(a.owner);
    expect(byName.body.data.items.map((p) => p.sku)).toEqual(['R-2']);
    const bySku = await request(app).get('/api/products?search=d-1').set(a.owner);
    expect(bySku.body.data.items.map((p) => p.name)).toEqual(['Toor Dal']);
  });

  it('treats search text literally (no regex injection)', async () => {
    const { a } = await seed();
    const res = await request(app).get('/api/products?search=.*').set(a.owner);
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(0);
  });

  it('filters by category, uncategorised and low stock', async () => {
    const { a, rice } = await seed();
    const inRice = await request(app).get(`/api/products?category=${rice.id}`).set(a.owner);
    expect(inRice.body.data.pagination.total).toBe(2);

    const none = await request(app).get('/api/products?category=none').set(a.owner);
    expect(none.body.data.items.map((p) => p.sku)).toEqual(['D-1']);

    const low = await request(app).get('/api/products?lowStock=true').set(a.owner);
    expect(low.body.data.items.map((p) => p.sku).sort()).toEqual(['D-1', 'R-2']);
  });

  it('sorts and paginates', async () => {
    const { a } = await seed();
    const page1 = await request(app).get('/api/products?limit=2&sort=price_asc').set(a.owner);
    expect(page1.body.data.items).toHaveLength(2);
    expect(page1.body.data.items[0].sku).toBe('D-1'); // cheapest first
    expect(page1.body.data.pagination).toEqual({ page: 1, limit: 2, total: 3, pages: 2 });

    const page2 = await request(app).get('/api/products?limit=2&page=2&sort=price_asc').set(a.owner);
    expect(page2.body.data.items).toHaveLength(1);
  });

  it('rejects an oversized page limit', async () => {
    const { a } = await seed();
    expect((await request(app).get('/api/products?limit=1000').set(a.owner)).status).toBe(400);
  });
});

// ---- products: update, archive ---------------------------------------------

describe('updating and archiving', () => {
  it('updates fields but never the stock', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const id = (await createProduct(a.owner)).body.data.product.id;

    const res = await request(app)
      .patch(`/api/products/${id}`)
      .set(a.owner)
      .send({ sellingPrice: 250000, stock: 9999, business: a.ownerId });

    expect(res.status).toBe(200);
    expect(res.body.data.product.sellingPrice).toBe(250000);
    expect(res.body.data.product.stock).toBe(40); // unchanged
  });

  it('rejects an empty update and a duplicate SKU', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const first = (await createProduct(a.owner)).body.data.product.id;
    await createProduct(a.owner, { sku: 'OTHER' });

    expect((await request(app).patch(`/api/products/${first}`).set(a.owner).send({})).status).toBe(400);
    expect((await request(app).patch(`/api/products/${first}`).set(a.owner).send({ sku: 'other' })).status).toBe(409);
  });

  it('staff cannot edit or archive', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const id = (await createProduct(a.owner)).body.data.product.id;
    expect((await request(app).patch(`/api/products/${id}`).set(a.staff).send({ name: 'Nope' })).status).toBe(403);
    expect((await request(app).delete(`/api/products/${id}`).set(a.staff)).status).toBe(403);
  });

  it('archives instead of deleting, hides archived by default, and restores', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const id = (await createProduct(a.owner)).body.data.product.id;

    const archived = await request(app).delete(`/api/products/${id}`).set(a.owner);
    expect(archived.body.data.product.isActive).toBe(false);

    const active = await request(app).get('/api/products').set(a.owner);
    expect(active.body.data.items).toHaveLength(0);
    const onlyArchived = await request(app).get('/api/products?status=archived').set(a.owner);
    expect(onlyArchived.body.data.items).toHaveLength(1);
    // The record still exists.
    expect((await request(app).get(`/api/products/${id}`).set(a.owner)).status).toBe(200);

    const restored = await request(app).post(`/api/products/${id}/restore`).set(a.owner);
    expect(restored.body.data.product.isActive).toBe(true);
  });
});

// ---- image upload ------------------------------------------------------------

describe('product image', () => {
  it('stores a real image and lets the owner replace and remove it', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const id = (await createProduct(a.owner)).body.data.product.id;

    const first = await request(app).post(`/api/products/${id}/image`).set(a.owner).attach('image', PNG, 'photo.png');
    expect(first.status).toBe(200);
    const image = first.body.data.product.image;
    expect(image.url).toContain(`/uploads/${a.business.id}/products/`);
    expect(image.url.endsWith('.png')).toBe(true);
    expect(image.provider).toBe('local');

    // The file is actually served, with the header that lets the React app show it.
    const path = new URL(image.url).pathname;
    const served = await request(app).get(path);
    expect(served.status).toBe(200);
    expect(served.headers['cross-origin-resource-policy']).toBe('cross-origin');

    const second = await request(app).post(`/api/products/${id}/image`).set(a.owner).attach('image', PNG, 'again.png');
    expect(second.body.data.product.image.url).not.toBe(image.url);
    // The old file was removed.
    expect((await request(app).get(path)).status).toBe(404);

    const removed = await request(app).delete(`/api/products/${id}/image`).set(a.owner);
    expect(removed.body.data.product.image).toBeNull();
  });

  it('rejects a file that is not an image even if it is named .png', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const id = (await createProduct(a.owner)).body.data.product.id;
    const fake = Buffer.from('<?php echo "hello"; ?>');

    const res = await request(app)
      .post(`/api/products/${id}/image`)
      .set(a.owner)
      .attach('image', fake, { filename: 'evil.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
  });

  it('rejects an image over 2 MB', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const id = (await createProduct(a.owner)).body.data.product.id;
    const big = Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024 + 1)]);

    const res = await request(app).post(`/api/products/${id}/image`).set(a.owner).attach('image', big, 'big.png');
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/2 MB/);
  });

  it('answers 400 when no file is sent, and 403 for staff', async () => {
    const a = await makeBusiness('Alpha', 'a@test.com');
    const id = (await createProduct(a.owner)).body.data.product.id;
    expect((await request(app).post(`/api/products/${id}/image`).set(a.owner)).status).toBe(400);
    expect((await request(app).post(`/api/products/${id}/image`).set(a.staff).attach('image', PNG, 'x.png')).status).toBe(403);
  });
});
