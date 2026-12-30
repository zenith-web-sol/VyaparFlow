import 'dotenv/config';
import { z } from 'zod';

// Validate environment variables once at startup. If something is missing the
// app fails immediately with a clear message instead of crashing later.
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(5000),
  // How many proxies sit in front of the API. 1 = Render only. 2 = Vercel forwarding /api to
  // Render (the same-origin setup), so the real visitor address is still found.
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 chars'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 chars'),
  JWT_ACCESS_EXPIRES: z.string().default('15m'),
  JWT_REFRESH_EXPIRES: z.string().default('7d'),
  CLIENT_ORIGINS: z.string().default('http://localhost:5173'),
  // Product images. With CLOUDINARY_URL set, images go to Cloudinary (use this in
  // production: Render's free disk is wiped on every deploy). Without it, images are
  // saved in UPLOAD_DIR and served by this API (fine for local development).
  CLOUDINARY_URL: z.string().optional(),
  UPLOAD_DIR: z.string().default('uploads'),
  // Public address of this API, used to build links to locally stored images.
  PUBLIC_API_URL: z.string().optional(),
  // Invoices use the built-in Helvetica font (English letters only). To print other
  // scripts, such as Hindi product names, point these at a TrueType font that has them
  // (for example Noto Sans Devanagari). Both must be set.
  // Optional email. Without SMTP_URL no email is sent (the app works the same, and logs
  // a line instead). Example: smtps://user:password@smtp.example.com:465
  SMTP_URL: z.string().optional(),
  MAIL_FROM: z.string().default('VyaparFlow <no-reply@vyaparflow.local>'),
  // Email over HTTPS (Brevo). Use this on hosts that block SMTP ports, such as Render's
  // free plan. If both are set, Brevo wins.
  BREVO_API_KEY: z.string().optional(),
  // Google sign-in: the Firebase project id. Without it, the Google buttons are refused.
  FIREBASE_PROJECT_ID: z.string().optional(),
  // Razorpay (use TEST keys, which start with rzp_test_). Without both, paid plans cannot
  // be bought and the billing page says so.
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  INVOICE_FONT_REGULAR: z.string().optional(),
  INVOICE_FONT_BOLD: z.string().optional(),
});

// Extra rules that apply only in production, where a weak setting is a real risk.
const productionChecks = schema.superRefine((value, ctx) => {
  if (value.NODE_ENV !== 'production') return;
  const problem = (path, message) => ctx.addIssue({ code: 'custom', path: [path], message });
  if (value.JWT_ACCESS_SECRET.length < 32) problem('JWT_ACCESS_SECRET', 'must be at least 32 characters in production');
  if (value.JWT_REFRESH_SECRET.length < 32) problem('JWT_REFRESH_SECRET', 'must be at least 32 characters in production');
  if (value.JWT_ACCESS_SECRET === value.JWT_REFRESH_SECRET) problem('JWT_REFRESH_SECRET', 'must differ from JWT_ACCESS_SECRET');
  const origins = value.CLIENT_ORIGINS.split(',').map((o) => o.trim());
  if (origins.some((o) => !o.startsWith('https://') || o === '*')) problem('CLIENT_ORIGINS', 'must be https:// addresses in production');
});

const parsed = productionChecks.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = {
  ...parsed.data,
  isProd: parsed.data.NODE_ENV === 'production',
  clientOrigins: parsed.data.CLIENT_ORIGINS.split(',').map((o) => o.trim()),
  publicApiUrl: (parsed.data.PUBLIC_API_URL || `http://localhost:${parsed.data.PORT}`).replace(/\/$/, ''),
};
