import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { toPaise, fromPaise } from '../src/utils/money.js';

describe('GET /api/health', () => {
  it('returns a consistent success shape', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
  });
});

describe('error handling', () => {
  it('returns JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('blocks disallowed CORS origins', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
  });

  it('allows the configured client origin', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(res.status).toBe(200);
  });
});

describe('money helpers', () => {
  it('converts rupees to integer paise without float drift', () => {
    expect(toPaise(10.5)).toBe(1050);
    expect(toPaise(0.1 + 0.2)).toBe(30);
    expect(fromPaise(1050)).toBe(10.5);
  });
});
