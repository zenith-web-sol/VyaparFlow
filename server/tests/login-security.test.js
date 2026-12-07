import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';

// Must run before the app (and its env parsing) is imported.
vi.hoisted(() => {
  process.env.FIREBASE_PROJECT_ID = 'vf-test';
});

import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app.js';
import OtpChallenge from '../src/models/OtpChallenge.js';
import RefreshSession from '../src/models/RefreshSession.js';
import User from '../src/models/User.js';
import { sentMail } from '../src/utils/mailer.js';
import { setCertSourceForTests } from '../src/utils/googleToken.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(async () => {
  await clearTestDb();
  sentMail.length = 0;
});

const PASSWORD = 'Passw0rdOK';
const register = async (email = 'owner@test.com', overrides = {}) => {
  const res = await request(app).post('/api/auth/register').send({ businessName: 'Alpha Traders', name: 'Asha Owner', email, password: PASSWORD, ...overrides });
  return { res, auth: { Authorization: `Bearer ${res.body.data?.accessToken}` }, user: res.body.data?.user };
};
const codeFor = (email) => {
  const mail = [...sentMail].reverse().find((m) => m.to === email);
  return mail?.text.match(/\b(\d{6})\b/)?.[1];
};
const login = (email = 'owner@test.com', password = PASSWORD) => request(app).post('/api/auth/login').send({ email, password });

async function enableTwoFactor(auth, email = 'owner@test.com') {
  const asked = await request(app).post('/api/auth/2fa/request').set(auth);
  expect(asked.status).toBe(200);
  const done = await request(app).post('/api/auth/2fa').set(auth).send({ challengeToken: asked.body.data.challengeToken, code: codeFor(email), enabled: true });
  expect(done.status).toBe(200);
  return done;
}

describe('two-step verification by email code', () => {
  it('emails a confirmation with a button back to the app, and escapes the name', async () => {
    const { auth } = await register({ name: '<b>Asha</b>' });
    await enableTwoFactor(auth);
    const mail = sentMail.find((m) => m.subject === 'Two-step verification is now on');
    expect(mail.to).toBe('owner@test.com');
    expect(mail.html).toContain('Go to VyaparFlow');
    expect(mail.html).toContain('&lt;b&gt;Asha&lt;/b&gt;');
    expect(mail.html).not.toContain('<b>Asha</b>');
    expect(mail.text).toContain('If this was not you');
  });

  it('turns on only after the person proves they can read the email', async () => {
    const { auth } = await register();
    const asked = await request(app).post('/api/auth/2fa/request').set(auth);
    const wrong = await request(app).post('/api/auth/2fa').set(auth).send({ challengeToken: asked.body.data.challengeToken, code: '000000', enabled: true });
    expect(wrong.status).toBe(400);
    expect((await User.findOne({ email: 'owner@test.com' })).twoFactorEnabled).toBe(false);
    const ok = await enableTwoFactor(auth);
    expect(ok.body.data.user.twoFactorEnabled).toBe(true);
  });

  it('asks for a code after the password, and gives no session before it', async () => {
    const { auth } = await register();
    await enableTwoFactor(auth);
    sentMail.length = 0;

    const first = await login();
    expect(first.status).toBe(200);
    expect(first.body.data.requiresOtp).toBe(true);
    expect(first.body.data.accessToken).toBeUndefined();
    expect(first.headers['set-cookie']).toBeUndefined();

    const token = first.body.data.challengeToken;
    const wrong = await request(app).post('/api/auth/login/verify').send({ challengeToken: token, code: '123456' });
    expect(wrong.status).toBe(400);
    const code = codeFor('owner@test.com');
    const ok = await request(app).post('/api/auth/login/verify').send({ challengeToken: token, code });
    expect(ok.status).toBe(200);
    expect(ok.body.data.accessToken).toBeTruthy();
    expect(ok.headers['set-cookie'].join(';')).toContain('HttpOnly');

    // A code works once.
    expect((await request(app).post('/api/auth/login/verify').send({ challengeToken: token, code })).status).toBe(400);
  });

  it('a wrong password never sends a code', async () => {
    const { auth } = await register();
    await enableTwoFactor(auth);
    sentMail.length = 0;
    expect((await login('owner@test.com', 'WrongPass1')).status).toBe(401);
    expect(sentMail).toHaveLength(0);
  });

  it('locks a challenge after five wrong guesses, even for the right code', async () => {
    const { auth } = await register();
    await enableTwoFactor(auth);
    sentMail.length = 0;
    const token = (await login()).body.data.challengeToken;
    const code = codeFor('owner@test.com');
    const wrongCode = code === '111111' ? '222222' : '111111';
    for (let i = 0; i < 5; i += 1) {
      expect((await request(app).post('/api/auth/login/verify').send({ challengeToken: token, code: wrongCode })).status).toBe(400);
    }
    expect((await request(app).post('/api/auth/login/verify').send({ challengeToken: token, code })).status).toBe(400);
  });

  it('a code for one purpose or one person does not work for another', async () => {
    const a = await register('a@test.com');
    const b = await register('b@test.com', { businessName: 'Beta Traders' });
    const asked = await request(app).post('/api/auth/2fa/request').set(a.auth);
    const code = codeFor('a@test.com');
    // wrong endpoint (security ticket used as a login ticket)
    expect((await request(app).post('/api/auth/login/verify').send({ challengeToken: asked.body.data.challengeToken, code })).status).toBe(400);
    // another logged-in person presenting someone else's ticket
    expect((await request(app).post('/api/auth/2fa').set(b.auth).send({ challengeToken: asked.body.data.challengeToken, code, enabled: true })).status).toBe(400);
  });

  it('resends only after a minute, and the new code replaces the old', async () => {
    const { auth } = await register();
    await enableTwoFactor(auth);
    sentMail.length = 0;
    const token = (await login()).body.data.challengeToken;
    const firstCode = codeFor('owner@test.com');
    expect(sentMail).toHaveLength(1);

    expect((await request(app).post('/api/auth/otp/resend').send({ challengeToken: token })).status).toBe(200);
    expect(sentMail).toHaveLength(1); // too soon: nothing sent, same answer

    await OtpChallenge.updateMany({}, { lastSentAt: new Date(Date.now() - 120_000) });
    expect((await request(app).post('/api/auth/otp/resend').send({ challengeToken: token })).status).toBe(200);
    expect(sentMail).toHaveLength(2);
    const secondCode = codeFor('owner@test.com');
    if (secondCode !== firstCode) {
      expect((await request(app).post('/api/auth/login/verify').send({ challengeToken: token, code: firstCode })).status).toBe(400);
    }
    expect((await request(app).post('/api/auth/login/verify').send({ challengeToken: token, code: secondCode })).status).toBe(200);
  });

  it('can be turned off with a fresh code', async () => {
    const { auth } = await register();
    await enableTwoFactor(auth);
    const asked = await request(app).post('/api/auth/2fa/request').set(auth);
    const off = await request(app).post('/api/auth/2fa').set(auth).send({ challengeToken: asked.body.data.challengeToken, code: codeFor('owner@test.com'), enabled: false });
    expect(off.body.data.user.twoFactorEnabled).toBe(false);
    expect((await login()).body.data.accessToken).toBeTruthy();
  });

  it('needs a login for the security endpoints and valid input', async () => {
    expect((await request(app).post('/api/auth/2fa/request')).status).toBe(401);
    expect((await request(app).post('/api/auth/login/verify').send({ challengeToken: 'x', code: 'abc' })).status).toBe(400);
    expect((await request(app).post('/api/auth/login/verify').send({ challengeToken: 'a'.repeat(43), code: '123456' })).status).toBe(400);
  });
});

describe('forgot password', () => {
  it('answers the same for known and unknown emails, and only emails real accounts', async () => {
    await register();
    const known = await request(app).post('/api/auth/password/forgot').send({ email: 'owner@test.com' });
    const unknown = await request(app).post('/api/auth/password/forgot').send({ email: 'nobody@test.com' });
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(Object.keys(unknown.body.data)).toEqual(Object.keys(known.body.data));
    expect(sentMail.filter((m) => m.subject.includes('Reset'))).toHaveLength(1);
    expect(sentMail.at(-1).to).toBe('owner@test.com');
  });

  it('changes the password, signs out every device and rejects wrong codes or weak passwords', async () => {
    const { res } = await register();
    const userId = res.body.data.user.id;
    const { body } = await request(app).post('/api/auth/password/forgot').send({ email: 'owner@test.com' });
    const code = codeFor('owner@test.com');

    const body0 = { challengeToken: body.data.challengeToken, code, password: 'BrandNew123' };
    expect((await request(app).post('/api/auth/password/reset').send({ ...body0, code: '000000' })).status).toBe(400);
    expect((await request(app).post('/api/auth/password/reset').send({ ...body0, password: 'short' })).status).toBe(400);
    expect((await request(app).post('/api/auth/password/reset').send(body0)).status).toBe(200);

    expect((await login('owner@test.com', PASSWORD)).status).toBe(401);
    expect((await login('owner@test.com', 'BrandNew123')).status).toBe(200);
    expect(await RefreshSession.countDocuments({ user: userId, revokedAt: null })).toBe(1); // only the new login
    expect((await request(app).post('/api/auth/password/reset').send(body0)).status).toBe(400); // code used up
  });

  it('does not work for a deactivated account', async () => {
    await register();
    await User.updateOne({ email: 'owner@test.com' }, { isActive: false });
    sentMail.length = 0;
    await request(app).post('/api/auth/password/forgot').send({ email: 'owner@test.com' });
    expect(sentMail).toHaveLength(0);
  });
});

// ---- Google ---------------------------------------------------------------------
describe('Google sign-in', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const otherKey = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
  const publicPem = publicKey.export({ type: 'spki', format: 'pem' });

  beforeAll(() => setCertSourceForTests(async () => ({ keys: { k1: publicPem }, maxAge: 3600 })));

  const idToken = ({ sub = 'google-sub-1', email = 'owner@test.com', name = 'Asha Owner', key = privateKey, aud = 'vf-test', verified = true, provider = 'google.com', expiresIn = '10m', kid = 'k1' } = {}) =>
    jwt.sign({ email, email_verified: verified, name, firebase: { sign_in_provider: provider } }, key, {
      algorithm: 'RS256', keyid: kid, subject: sub, audience: aud, issuer: 'https://securetoken.google.com/vf-test', expiresIn,
    });
  const google = (token) => request(app).post('/api/auth/google').send({ idToken: token });
  const googleSignUp = (token, businessName = 'Alpha Traders') => request(app).post('/api/auth/google/register').send({ idToken: token, businessName });

  it('creates a workspace with Google, then logs in with it', async () => {
    const created = await googleSignUp(idToken());
    expect(created.status).toBe(201);
    expect(created.body.data.user).toMatchObject({ email: 'owner@test.com', role: 'owner', googleLinked: true, passwordSet: false });
    expect(created.body.data.user.googleId).toBeUndefined();
    const again = await google(idToken());
    expect(again.status).toBe(200);
    expect(again.body.data.accessToken).toBeTruthy();
  });

  it('says "no account" (with the email) when Google is new here', async () => {
    const res = await google(idToken({ sub: 'new-person', email: 'new@test.com' }));
    expect(res.status).toBe(404);
    expect(res.body.details).toMatchObject({ code: 'NO_ACCOUNT', email: 'new@test.com' });
  });

  it('never signs in by email alone: a password account must link Google from inside', async () => {
    const { auth } = await register('owner@test.com');
    const attempt = await google(idToken());
    expect(attempt.status).toBe(409);
    expect(attempt.body.details.code).toBe('EMAIL_HAS_PASSWORD_ACCOUNT');
    expect(attempt.body.data?.accessToken).toBeUndefined();
    expect((await googleSignUp(idToken())).status).toBe(409);

    const linked = await request(app).post('/api/auth/google/link').set(auth).send({ idToken: idToken() });
    expect(linked.status).toBe(200);
    expect(linked.body.data.user.googleLinked).toBe(true);
    expect((await google(idToken())).status).toBe(200);
  });

  it('link needs the same email and a Google account nobody else uses', async () => {
    const a = await register('a@test.com');
    const b = await register('b@test.com', { businessName: 'Beta Traders' });
    expect((await request(app).post('/api/auth/google/link').set(a.auth).send({ idToken: idToken({ email: 'someone-else@test.com' }) })).status).toBe(400);
    await request(app).post('/api/auth/google/link').set(a.auth).send({ idToken: idToken({ email: 'a@test.com' }) });
    expect((await request(app).post('/api/auth/google/link').set(b.auth).send({ idToken: idToken({ email: 'b@test.com' }) })).status).toBe(409); // same Google id
    expect((await request(app).post('/api/auth/google/link').send({ idToken: idToken() })).status).toBe(401);
  });

  it('rejects tokens that are forged, expired, for another project, unverified or not from Google', async () => {
    const bad = [
      idToken({ key: otherKey }),
      idToken({ aud: 'another-project' }),
      idToken({ expiresIn: -60 }),
      idToken({ provider: 'password' }),
      idToken({ kid: 'unknown-key' }),
      `${Buffer.from('{"alg":"none","kid":"k1"}').toString('base64url')}.${Buffer.from(JSON.stringify({ sub: 'x', email: 'owner@test.com', email_verified: true })).toString('base64url')}.`,
      `${'a'.repeat(120)}`,
    ];
    for (const token of bad) expect([400, 401]).toContain((await google(token)).status);
    expect((await google(idToken({ verified: false }))).status).toBe(400);
    expect(await User.countDocuments()).toBe(0);
  });

  it('keeps deactivated Google users out', async () => {
    await googleSignUp(idToken());
    await User.updateOne({ email: 'owner@test.com' }, { isActive: false });
    expect((await google(idToken())).status).toBe(403);
  });

  it('a Google-only owner can choose a password through forgot password', async () => {
    await googleSignUp(idToken());
    expect((await login('owner@test.com', 'Anything123')).status).toBe(401); // random password nobody knows
    const { body } = await request(app).post('/api/auth/password/forgot').send({ email: 'owner@test.com' });
    await request(app).post('/api/auth/password/reset').send({ challengeToken: body.data.challengeToken, code: codeFor('owner@test.com'), password: 'MyOwnPass99' });
    const ok = await login('owner@test.com', 'MyOwnPass99');
    expect(ok.status).toBe(200);
    expect(ok.body.data.user.passwordSet).toBe(true);
  });
});
