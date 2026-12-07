import Notification from '../models/Notification.js';
import Product from '../models/Product.js';
import { ROLES } from '../constants/roles.js';
import { emitToBusiness } from '../realtime/realtime.js';

// Notifications are stored once per business and filtered by audience. Writing is
// best-effort (see track.js): a failed notification never breaks the action itself.

const audienceFilter = (user) => (user.role === ROLES.OWNER ? ['all', 'owner'] : ['all']);

const shape = (notification, userId) => {
  const json = notification.toJSON();
  const { readBy, ...rest } = json;
  return { ...rest, read: userId ? (readBy ?? []).some((id) => String(id) === String(userId)) : false };
};

export async function createNotification(business, { audience = 'all', type, title, body, link }) {
  const notification = await Notification.create({ business, audience, type, title, body, link });
  emitToBusiness(business, audience, 'notification', shape(notification, null));
  return notification;
}

export async function listNotifications(user, { limit }) {
  const filter = { business: user.business, audience: { $in: audienceFilter(user) } };
  const [rows, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1, _id: -1 }).limit(limit),
    Notification.countDocuments({ ...filter, readBy: { $ne: user.id } }),
  ]);
  return { items: rows.map((row) => shape(row, user.id)), unread };
}

// ids: mark these; all: true marks everything this person can see.
export async function markRead(user, { ids, all }) {
  const filter = { business: user.business, audience: { $in: audienceFilter(user) }, readBy: { $ne: user.id } };
  if (!all) filter._id = { $in: ids };
  const result = await Notification.updateMany(filter, { $addToSet: { readBy: user.id } });
  return { updated: result.modifiedCount };
}

// ---- Low-stock detection -------------------------------------------------------
// A product is "low" when stock <= its alert level. We only notify when a change
// CROSSES that line (it was above, now it is at or below), so a product that stays low
// does not send an alert for every sale.
export async function notifyLowStock(business, sold) {
  if (!sold.length) return;
  const products = await Product.find({ _id: { $in: sold.map((item) => item.product) }, business, isActive: true })
    .select('name unit stock lowStockThreshold')
    .lean();
  const quantities = new Map(sold.map((item) => [String(item.product), item.quantity]));
  for (const product of products) {
    const removed = quantities.get(String(product._id)) ?? 0;
    const nowLow = product.stock <= product.lowStockThreshold;
    const wasLow = product.stock + removed <= product.lowStockThreshold;
    if (nowLow && !wasLow) await notifyProductLow(business, product);
  }
}

export function notifyProductLow(business, product) {
  return createNotification(business, {
    audience: 'all',
    type: 'low_stock',
    title: product.stock === 0 ? `${product.name} is out of stock` : `${product.name} is running low`,
    body: product.stock === 0 ? 'None left. Restock it to keep selling.' : `${product.stock} ${product.unit ?? ''} left (alert level ${product.lowStockThreshold})`.replace('  ', ' '),
    link: '/app/products?low=1',
  });
}
