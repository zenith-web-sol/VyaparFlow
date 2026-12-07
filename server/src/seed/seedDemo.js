import mongoose from 'mongoose';
import ActivityLog from '../models/ActivityLog.js';
import Business from '../models/Business.js';
import Category from '../models/Category.js';
import Customer from '../models/Customer.js';
import Notification from '../models/Notification.js';
import Order from '../models/Order.js';
import Payment from '../models/Payment.js';
import Product from '../models/Product.js';
import PurchaseOrder from '../models/PurchaseOrder.js';
import RefreshSession from '../models/RefreshSession.js';
import StockMovement from '../models/StockMovement.js';
import Supplier from '../models/Supplier.js';
import User from '../models/User.js';
import { ROLES } from '../constants/roles.js';
import { ApiError } from '../utils/ApiError.js';
import { formatINR } from '../utils/money.js';
import * as authService from '../services/auth.service.js';
import * as categoryService from '../services/category.service.js';
import * as customerService from '../services/customer.service.js';
import * as orderService from '../services/order.service.js';
import * as productService from '../services/product.service.js';
import * as purchaseService from '../services/purchase.service.js';
import * as supplierService from '../services/supplier.service.js';
import * as teamService from '../services/team.service.js';
import { CATEGORIES, CUSTOMERS, PRODUCTS, SUPPLIERS } from './catalog.js';
import { attachDemoImage } from './demoImages.js';

export const DEMO = {
  businessName: 'Sharma Wholesale Traders',
  owner: { name: 'Rajesh Sharma', email: 'owner@demo.vyaparflow.test' },
  staff: [
    { name: 'Amit Kumar', email: 'amit@demo.vyaparflow.test' },
    { name: 'Neha Singh', email: 'neha@demo.vyaparflow.test' },
  ],
  password: 'Demo@12345',
};

const TENANT_MODELS = [ActivityLog, Notification, Order, Payment, Product, PurchaseOrder, StockMovement, Supplier, Customer, Category];

// Same numbers every run, so two people seeding get the same demo.
function makeRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Removes the demo business and everything in it. Deleting goes straight to the
// collections: the ledgers refuse edits through Mongoose on purpose.
export async function removeDemo() {
  const owner = await User.findOne({ email: DEMO.owner.email }).lean();
  if (!owner) return false;
  const business = owner.business;
  for (const Model of TENANT_MODELS) await Model.collection.deleteMany({ business });
  const users = await User.find({ business }).select('_id').lean();
  await RefreshSession.collection.deleteMany({ user: { $in: users.map((u) => u._id) } });
  await User.collection.deleteMany({ business });
  await Business.collection.deleteOne({ _id: business });
  return true;
}

export async function demoExists() {
  return Boolean(await User.exists({ email: DEMO.owner.email }));
}

// options: { orders = 150, extraProducts = 0, days = 90, log = () => {} }
export async function seedDemo({ orders = 150, extraProducts = 0, days = 90, log = () => {} } = {}) {
  const random = makeRandom(20260);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const between = (min, max) => min + Math.floor(random() * (max - min + 1));
  const stats = { products: 0, customers: 0, suppliers: 0, purchases: 0, orders: 0, cancelled: 0, skipped: 0, payments: 0 };

  // ---- Business, owner, staff -------------------------------------------------
  const registered = await authService.register({ businessName: DEMO.businessName, ...DEMO.owner, password: DEMO.password });
  const businessId = registered.business._id;
  const owner = { id: String(registered.user._id), business: businessId, role: ROLES.OWNER, name: DEMO.owner.name, email: DEMO.owner.email };
  const staffUsers = [];
  for (const person of DEMO.staff) {
    const member = await teamService.createStaff(owner, { ...person, password: DEMO.password });
    staffUsers.push({ id: String(member.id), business: businessId, role: ROLES.STAFF, name: person.name, email: person.email });
  }
  await Business.updateOne({ _id: businessId }, { $set: { phone: '+91 98765 43210', address: { line1: '14, Chowk Mandi Road', city: 'Varanasi', state: 'Uttar Pradesh', pincode: '221001' }, taxId: '09AAAAA0000A1Z5' } }).catch(() => {});
  log(`Business "${DEMO.businessName}" with 1 owner and ${staffUsers.length} staff`);

  // ---- Catalogue ---------------------------------------------------------------
  const categoryIds = [];
  for (const name of CATEGORIES) categoryIds.push(String((await categoryService.createCategory(businessId, { name })).id));

  const catalogue = PRODUCTS.map(([name, sku, cat, unit, cost, sell, tax, low]) => ({ name, sku, category: categoryIds[cat], cat, unit, costPrice: cost * 100, sellingPrice: sell * 100, taxRate: tax, lowStockThreshold: low }));
  for (let i = 1; i <= extraProducts; i += 1) {
    const cost = between(20, 900) * 100;
    catalogue.push({
      name: `Sample item ${String(i).padStart(5, '0')}`,
      sku: `SAMPLE-${String(i).padStart(5, '0')}`,
      category: pick(categoryIds),
      cat: between(0, CATEGORIES.length - 1),
      unit: 'pcs',
      costPrice: cost,
      sellingPrice: Math.round(cost * 1.12),
      taxRate: pick([0, 5, 12, 18]),
      lowStockThreshold: between(5, 30),
    });
  }
  const products = [];
  for (const item of catalogue) {
    const { cat, ...input } = item;
    const created = await productService.createProduct(owner, input);
    products.push({ ...item, id: String(created.id) });
    await attachDemoImage(owner, String(created.id), item.sku);
  }
  stats.products = products.length;

  const suppliers = [];
  for (const [name, city, cats] of SUPPLIERS) {
    const created = await supplierService.createSupplier(owner, { name, phone: `+91 9${between(100000000, 999999999)}`, address: { city, state: 'Uttar Pradesh' } });
    suppliers.push({ id: String(created.id), cats });
  }
  stats.suppliers = suppliers.length;

  const customers = [];
  for (const [name, company, city, limit] of CUSTOMERS) {
    const created = await customerService.createCustomer(owner, {
      name,
      ...(company && { company }),
      phone: `+91 9${between(100000000, 999999999)}`,
      address: { city, state: 'Uttar Pradesh' },
      creditLimit: limit === null ? null : limit * 100,
    });
    customers.push(String(created.id));
  }
  stats.customers = customers.length;
  log(`${products.length} products, ${suppliers.length} suppliers, ${customers.length} customers`);

  // ---- A simulated timeline -----------------------------------------------------
  // Everything is created through the real services (so every rule and ledger runs),
  // then its timestamps are moved back to the simulated moment.
  const activity = [];
  const dayMs = 24 * 3600 * 1000;
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  async function backdate(since, when) {
    const filter = { business: businessId, createdAt: { $gte: since } };
    await Promise.all([
      Order.collection.updateMany(filter, [{ $set: { createdAt: when, updatedAt: when, cancelledAt: { $cond: [{ $ifNull: ['$cancelledAt', false] }, when, '$$REMOVE'] } } }]),
      PurchaseOrder.collection.updateMany(filter, [{ $set: { createdAt: when, updatedAt: when, receivedAt: { $cond: [{ $ifNull: ['$receivedAt', false] }, when, '$$REMOVE'] } } }]),
      StockMovement.collection.updateMany(filter, { $set: { createdAt: when } }),
      Payment.collection.updateMany(filter, { $set: { createdAt: when } }),
    ]);
  }
  const note = (user, action, entityType, entityId, summary, when) =>
    activity.push({ business: businessId, actor: new mongoose.Types.ObjectId(user.id), actorName: user.name, actorRole: user.role, action, entityType, entityId: new mongoose.Types.ObjectId(String(entityId)), summary, createdAt: when });

  async function restock(when, onlyLow) {
    for (const supplier of suppliers) {
      const wanted = products.filter((p) => supplier.cats.includes(p.cat) && (!onlyLow ? true : p.needs));
      if (wanted.length === 0) continue;
      const lines = wanted.slice(0, 40).map((p) => ({ product: p.id, quantity: onlyLow ? between(40, 120) : between(60, 200), unitCost: p.costPrice }));
      const since = new Date();
      try {
        const po = await purchaseService.createPurchase(owner, { supplier: supplier.id, items: lines });
        const received = await purchaseService.receivePurchase(owner, String(po.id));
        // Pay most of it off: suppliers are paid in part, so a balance remains.
        const pay = Math.floor((received.total * between(55, 100)) / 100);
        if (pay > 0) {
          await supplierService.recordPayment(owner, supplier.id, { amount: pay, method: pick(['bank', 'upi', 'cheque']), note: received.number });
          stats.payments += 1;
        }
        stats.purchases += 1;
        await backdate(since, when);
        note(owner, 'purchase.received', 'purchase', po.id, `Received goods for purchase order ${received.number}`, when);
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        stats.skipped += 1;
      }
    }
  }

  // Opening stock: a first big purchase from every supplier, 'days' ago.
  await restock(new Date(startOfToday.getTime() - days * dayMs + 8 * 3600 * 1000), false);
  const stockNow = async () => new Map((await Product.find({ business: businessId }).select('stock lowStockThreshold').lean()).map((p) => [String(p._id), p]));

  const perDay = Math.max(1, Math.ceil(orders / days));
  let made = 0;
  for (let d = days - 1; d >= 0 && made < orders; d -= 1) {
    const dayStart = startOfToday.getTime() - d * dayMs;
    const count = Math.min(orders - made, Math.max(0, perDay + between(-1, 2)));
    const times = Array.from({ length: count }, () => dayStart + between(9 * 60, 20 * 60) * 60 * 1000).sort((a, b) => a - b);

    // Top up anything running low once a day, before the shop opens.
    const stock = await stockNow();
    for (const p of products) {
      const s = stock.get(p.id);
      p.needs = s.stock <= s.lowStockThreshold * 2;
    }
    if (products.some((p) => p.needs)) await restock(new Date(dayStart + 8 * 3600 * 1000), true);

    for (const time of times) {
      const when = new Date(time);
      const seller = random() < 0.4 ? owner : pick(staffUsers);
      const walkIn = random() < 0.3;
      const lines = [];
      for (const p of Array.from({ length: between(1, 5) }, () => pick(products))) {
        if (lines.some((l) => l.product === p.id)) continue;
        lines.push({ product: p.id, quantity: p.unit === 'pack' || p.unit === 'bottle' || p.unit === 'jar' ? between(6, 36) : between(1, 8) });
      }
      const input = { items: lines, paymentMethod: pick(['cash', 'cash', 'upi', 'bank']) };
      if (walkIn) input.payInFull = true;
      else {
        input.customer = pick(customers);
        // Half the customers pay on the spot, the rest buy on credit and pay later.
        if (random() < 0.5) input.payInFull = true;
      }
      const since = new Date();
      try {
        let order;
        try {
          order = await orderService.createOrder(seller, input);
        } catch (error) {
          // A credit-limit refusal is realistic: the shopkeeper takes a part payment instead.
          if (!(error instanceof ApiError) || error.statusCode !== 409 || walkIn) throw error;
          order = await orderService.createOrder(seller, { ...input, payInFull: true });
        }
        made += 1;
        stats.orders += 1;
        await backdate(since, when);
        note(seller, 'order.created', 'order', order.id, `Made order ${order.number} for ${order.customer?.name ?? 'a walk-in customer'}, ${formatINR(order.total)}`, when);

        if (random() < 0.03) {
          const cancelSince = new Date();
          await orderService.cancelOrder(owner, String(order.id));
          await backdate(cancelSince, new Date(time + 1000));
          await Order.collection.updateOne({ _id: new mongoose.Types.ObjectId(String(order.id)) }, { $set: { cancelledAt: new Date(time + 1000) } });
          stats.cancelled += 1;
          note(owner, 'order.cancelled', 'order', order.id, `Cancelled order ${order.number}`, new Date(time + 1000));
        }
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        stats.skipped += 1; // not enough stock, archived customer, cannot cancel: all normal
      }
    }

    // Customers pay some of what they owe, a few times a week.
    if (d % 3 === 0) {
      const owing = await Customer.find({ business: businessId, balance: { $gt: 0 } }).select('balance').lean();
      for (const customer of owing.slice(0, 4)) {
        const amount = Math.floor((customer.balance * between(40, 100)) / 100);
        if (amount < 1) continue;
        const since = new Date();
        try {
          const when = new Date(dayStart + between(10, 19) * 3600 * 1000);
          const receiver = pick([owner, ...staffUsers]);
          await customerService.recordPayment(receiver, String(customer._id), { amount, method: pick(['cash', 'upi', 'bank']) });
          await backdate(since, when);
          note(receiver, 'customer.payment_received', 'customer', customer._id, `Received ${formatINR(amount)} payment`, when);
          stats.payments += 1;
        } catch (error) {
          if (!(error instanceof ApiError)) throw error;
        }
      }
    }
    if (made > 0 && d % 10 === 0) log(`  ... ${made} of ${orders} orders`);
  }

  if (activity.length) await ActivityLog.collection.insertMany(activity);
  await Business.updateOne({ _id: businessId }, { $set: { updatedAt: new Date() } });
  return { stats, credentials: { owner: DEMO.owner.email, staff: DEMO.staff.map((s) => s.email), password: DEMO.password }, businessId };
}
