import crypto from 'node:crypto';
import mongoose from 'mongoose';
import PDFDocument from 'pdfkit';
import Business from '../models/Business.js';
import PlanPayment from '../models/PlanPayment.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import { ROLES } from '../constants/roles.js';
import { PLANS, PERIODS, PAID_PLAN_IDS, priceFor } from '../constants/plans.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

// Billing with Razorpay (use TEST keys while this is a student project).
//
// Flow, and why it is built this way:
//  1. checkout:  the SERVER decides the price from its own plan table and asks Razorpay to
//                create an order for exactly that amount. The browser never sends a price.
//  2. The browser opens Razorpay's checkout (UPI, NetBanking, cards, wallets) for that order.
//  3. verify:    Razorpay hands the browser a signature. Only someone holding our secret key
//                can produce a valid one, so the server recomputes it and only then
//                activates the plan. A forged "payment succeeded" call fails here.
// Activation is idempotent: verifying the same payment twice changes nothing.

export const razorpayConfigured = () => Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);

const addMonths = (date, months) => {
  const d = new Date(date);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  if (d.getUTCDate() !== day) d.setUTCDate(0); // 31 Jan + 1 month -> 28/29 Feb
  return d;
};

// The plan that is actually in force right now.
export function effectiveSubscription(business, now = new Date()) {
  const sub = business.subscription ?? {};
  const paid = sub.plan && sub.plan !== 'starter' && PLANS[sub.plan] && sub.currentPeriodEnd && new Date(sub.currentPeriodEnd) > now;
  return paid
    ? { plan: sub.plan, period: sub.period, currentPeriodEnd: sub.currentPeriodEnd, active: true }
    : { plan: 'starter', period: null, currentPeriodEnd: null, active: false, expired: Boolean(sub.plan && sub.plan !== 'starter') };
}

export async function getBilling(user) {
  const business = await Business.findById(user.business).lean();
  if (!business) throw ApiError.notFound('Business not found');
  const [products, staff] = await Promise.all([
    Product.countDocuments({ business: user.business }),
    User.countDocuments({ business: user.business, role: ROLES.STAFF, isActive: true }),
  ]);
  return {
    configured: razorpayConfigured(),
    testMode: (env.RAZORPAY_KEY_ID ?? '').startsWith('rzp_test_'),
    subscription: effectiveSubscription(business),
    usage: { products, staff },
    plans: Object.values(PLANS),
  };
}

async function razorpayRequest(path, body) {
  let response;
  try {
    response = await fetch(`https://api.razorpay.com/v1${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64')}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new ApiError(503, 'Could not reach Razorpay. Try again in a moment.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error('Razorpay error:', response.status, data?.error?.description);
    throw new ApiError(502, 'Razorpay could not start this payment. Check the API keys and try again.');
  }
  return data;
}

export async function startCheckout(user, { plan, period }) {
  if (!razorpayConfigured()) throw new ApiError(503, 'Payments are not set up on this server yet');
  if (!PAID_PLAN_IDS.includes(plan)) throw ApiError.badRequest('Choose a paid plan');
  const amount = priceFor(plan, period);
  if (!amount) throw ApiError.badRequest('Choose monthly or yearly billing');

  const _id = new mongoose.Types.ObjectId();
  const order = await razorpayRequest('/orders', {
    amount,
    currency: 'INR',
    receipt: `vf_${_id}`, // Razorpay allows up to 40 characters
    notes: { business: String(user.business), plan, period },
  });
  if (order.amount !== amount || order.currency !== 'INR') throw new ApiError(502, 'Razorpay returned an unexpected order');

  await PlanPayment.create({
    _id,
    business: user.business,
    user: user.id,
    plan,
    period,
    amount,
    razorpayOrderId: order.id,
  });
  const business = await Business.findById(user.business).select('name email').lean();
  return {
    keyId: env.RAZORPAY_KEY_ID,
    orderId: order.id,
    amount,
    currency: 'INR',
    description: `${PLANS[plan].name} plan, ${period}`,
    prefill: { name: user.name, email: user.email ?? business?.email },
    businessName: business?.name,
  };
}

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

export const signatureFor = (orderId, paymentId) =>
  crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET ?? '').update(`${orderId}|${paymentId}`).digest('hex');

export async function verifyPayment(user, { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature }) {
  if (!razorpayConfigured()) throw new ApiError(503, 'Payments are not set up on this server yet');

  // Scoped to the caller's business: you cannot verify (or activate) someone else's order.
  const payment = await PlanPayment.findOne({ razorpayOrderId: orderId, business: user.business });
  if (!payment) throw ApiError.notFound('Payment not found');
  if (!safeEqual(signatureFor(orderId, paymentId), signature)) {
    throw ApiError.badRequest('We could not verify this payment, so your plan was not changed');
  }
  if (payment.status === 'paid') return { payment: payment.toJSON(), subscription: await currentSubscription(user.business) };

  const business = await Business.findById(user.business);
  const now = new Date();
  const current = effectiveSubscription(business, now);
  // Renewing the same plan adds time after the current period; anything else starts today.
  const start = current.active && current.plan === payment.plan ? new Date(current.currentPeriodEnd) : now;
  const end = addMonths(start, PERIODS[payment.period].months);

  // Claim the payment atomically so two simultaneous verify calls cannot both extend the plan.
  const claimed = await PlanPayment.findOneAndUpdate(
    { _id: payment._id, status: 'created' },
    {
      status: 'paid',
      razorpayPaymentId: paymentId,
      paidAt: now,
      periodStart: start,
      periodEnd: end,
      receiptNumber: `VF-${now.getUTCFullYear()}-${String(orderId).replace(/^order_/, '').slice(-8).toUpperCase()}`,
    },
    { new: true }
  );
  if (!claimed) return { payment: (await PlanPayment.findById(payment._id)).toJSON(), subscription: await currentSubscription(user.business) };

  business.subscription = { plan: payment.plan, period: payment.period, currentPeriodEnd: end };
  await business.save();
  return { payment: claimed.toJSON(), subscription: effectiveSubscription(business) };
}

async function currentSubscription(businessId) {
  return effectiveSubscription(await Business.findById(businessId).lean());
}

export async function listPayments(user) {
  const items = await PlanPayment.find({ business: user.business, status: 'paid' }).sort({ paidAt: -1 }).limit(100);
  return { items: items.map((item) => item.toJSON()) };
}

// ---- Plan limits (used by the product and team services) -----------------------------

export async function assertWithinLimit(businessId, kind) {
  const business = await Business.findById(businessId).select('subscription').lean();
  const plan = PLANS[effectiveSubscription(business).plan];
  const limit = plan.limits[kind];
  if (limit == null) return;
  const used =
    kind === 'products'
      ? await Product.countDocuments({ business: businessId })
      : await User.countDocuments({ business: businessId, role: ROLES.STAFF, isActive: true });
  if (used >= limit) {
    const what = kind === 'products' ? `${limit} products` : `${limit} staff accounts`;
    throw ApiError.forbidden(`The ${plan.name} plan allows ${what}. Upgrade your plan to add more.`);
  }
}

// ---- Receipt PDF ---------------------------------------------------------------------

export async function loadReceipt(user, id) {
  const payment = await PlanPayment.findOne({ _id: id, business: user.business, status: 'paid' }).lean();
  if (!payment) throw ApiError.notFound('Receipt not found');
  const business = await Business.findById(user.business).lean();
  return { payment, business };
}

export function createReceiptPdf({ payment, business }) {
  const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: `Receipt ${payment.receiptNumber}`, Producer: 'VyaparFlow' } });
  const rupees = `Rs. ${(payment.amount / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
  const date = (d) => new Date(d).toISOString().slice(0, 10);
  doc.font('Helvetica-Bold').fontSize(22).text('VyaparFlow');
  doc.font('Helvetica').fontSize(10).fillColor('#555').text('Plan payment receipt').moveDown(1.5);
  doc.fillColor('#000').fontSize(11);
  const row = (label, value) => {
    doc.font('Helvetica-Bold').text(label, { continued: true }).font('Helvetica').text(`  ${value}`);
    doc.moveDown(0.4);
  };
  row('Receipt number:', payment.receiptNumber);
  row('Billed to:', business.name);
  row('Plan:', `${PLANS[payment.plan]?.name ?? payment.plan} (${payment.period})`);
  row('Period:', `${date(payment.periodStart)} to ${date(payment.periodEnd)}`);
  row('Paid on:', date(payment.paidAt));
  row('Razorpay payment id:', payment.razorpayPaymentId);
  doc.moveDown(0.5).font('Helvetica-Bold').fontSize(16).text(`Amount paid: ${rupees}`);
  doc.moveDown(1.5).font('Helvetica').fontSize(9).fillColor('#555').text(
    'Amounts are before any applicable tax. If this was made with Razorpay test keys, no real money moved and this is not a tax invoice.'
  );
  return doc;
}
