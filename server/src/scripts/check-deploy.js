// Checks the environment the server is about to run in, before you deploy or after you
// change settings. It prints what is wrong in plain words. It never prints secret values.
//
//   NODE_ENV=production npm run check:deploy        (values come from server/.env or the shell)
import { env } from '../config/env.js';
import mongoose from 'mongoose';

const problems = [];
const warnings = [];
const ok = [];
const check = (condition, good, bad, { fatal = true } = {}) =>
  condition ? ok.push(good) : (fatal ? problems : warnings).push(bad);

check(env.isProd, 'NODE_ENV is production', 'NODE_ENV is not "production" (cookies will not be Secure/SameSite=None)', { fatal: false });
check(env.clientOrigins.every((o) => o.startsWith('https://')) || !env.isProd, 'CLIENT_ORIGINS are https', 'CLIENT_ORIGINS must be https:// addresses');
check(!env.clientOrigins.some((o) => o.endsWith('/')), 'CLIENT_ORIGINS have no trailing slash', 'CLIENT_ORIGINS must not end with "/"');
check(!env.clientOrigins.some((o) => o.includes('localhost')) || !env.isProd, 'CLIENT_ORIGINS point at the live site', 'CLIENT_ORIGINS still contains localhost', { fatal: false });
check(Boolean(env.CLOUDINARY_URL), 'Cloudinary is set (product images survive redeploys)', 'CLOUDINARY_URL is empty: product images are saved on Render\'s disk and DISAPPEAR on every deploy');
check(Boolean(env.BREVO_API_KEY || env.SMTP_URL), 'An email provider is set', 'No BREVO_API_KEY or SMTP_URL: sign-in codes and password resets cannot be emailed');
check(!env.BREVO_API_KEY || !env.MAIL_FROM.includes('vyaparflow.local'), 'MAIL_FROM is set', 'MAIL_FROM is still the placeholder: set it to the sender address you verified in Brevo');
check(Boolean(env.FIREBASE_PROJECT_ID), 'Google sign-in is set up', 'FIREBASE_PROJECT_ID is empty: "Continue with Google" will be refused', { fatal: false });
check(Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET), 'Razorpay keys are set', 'Razorpay keys are missing: paid plans cannot be bought', { fatal: false });
check(!env.RAZORPAY_KEY_ID || env.RAZORPAY_KEY_ID.startsWith('rzp_test_'), 'Razorpay is in TEST mode (no real money)', 'RAZORPAY_KEY_ID is a LIVE key: real money will be charged', { fatal: false });
check(Boolean(process.env.PUBLIC_API_URL), 'PUBLIC_API_URL is set', 'PUBLIC_API_URL is empty (only matters for locally stored images)', { fatal: false });

try {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
  ok.push(`MongoDB connected (${mongoose.connection.name})`);
  await mongoose.connection.close();
} catch (error) {
  problems.push(`Cannot connect to MongoDB: ${error.message} (Atlas > Network Access must allow 0.0.0.0/0 for Render)`);
}

for (const line of ok) console.log(`  ok       ${line}`);
for (const line of warnings) console.log(`  warning  ${line}`);
for (const line of problems) console.log(`  PROBLEM  ${line}`);
console.log(problems.length ? `\n${problems.length} problem(s) to fix.` : '\nNothing blocking.');
process.exit(problems.length ? 1 : 0);
