import { ROLES } from '../constants/roles.js';
import { formatINR } from '../utils/money.js';
import { createNotification, notifyLowStock, notifyProductLow } from '../services/notification.service.js';

// What to record for each tracked route (see middleware/track.js).
//   describe(req, data) -> { entityType, entityId, summary }   written to the activity log
//   notify(user, data)  -> optional: creates notifications
// `data` is the "data" part of the response the route just sent, so we only ever
// describe things that really happened.

const entity = (type, record, summary) => ({ entityType: type, entityId: record?.id, summary });
const person = (customer) => customer?.name ?? 'a walk-in customer';

export const HANDLERS = {
  // ---- Products and stock
  'product.created': { describe: (req, d) => entity('product', d.product, `Added product ${d.product.name} (${d.product.sku})`) },
  'product.updated': { describe: (req, d) => entity('product', d.product, `Edited product ${d.product.name}`) },
  'product.archived': { describe: (req, d) => entity('product', d.product, `Archived product ${d.product.name}`) },
  'product.restored': { describe: (req, d) => entity('product', d.product, `Restored product ${d.product.name}`) },
  'category.created': { describe: (req, d) => entity('category', d.category, `Added category ${d.category.name}`) },
  'category.renamed': { describe: (req, d) => entity('category', d.category, `Renamed a category to ${d.category.name}`) },
  'category.deleted': { describe: () => ({ entityType: 'category', summary: 'Deleted a category' }) },
  'stock.adjusted': {
    describe: (req, d) => {
      const change = d.movement.quantityChange;
      return entity('product', d.product, `${change > 0 ? 'Added' : 'Removed'} ${Math.abs(change)} ${d.product.unit ?? ''} of ${d.product.name} (stock now ${d.product.stock})`.replace('  ', ' '));
    },
    notify: async (user, d) => {
      const change = d.movement.quantityChange;
      if (change < 0 && d.product.isActive !== false && d.product.stock <= d.product.lowStockThreshold && d.product.stock - change > d.product.lowStockThreshold) {
        await notifyProductLow(user.business, d.product);
      }
    },
  },

  // ---- Customers and suppliers
  'customer.created': { describe: (req, d) => entity('customer', d.customer, `Added customer ${d.customer.name}`) },
  'customer.updated': { describe: (req, d) => entity('customer', d.customer, `Edited customer ${d.customer.name}`) },
  'customer.archived': { describe: (req, d) => entity('customer', d.customer, `Archived customer ${d.customer.name}`) },
  'customer.restored': { describe: (req, d) => entity('customer', d.customer, `Restored customer ${d.customer.name}`) },
  'customer.payment_received': { describe: (req, d) => entity('customer', d.customer, `Received ${formatINR(d.payment.amount)} from ${d.customer.name}`) },
  'supplier.created': { describe: (req, d) => entity('supplier', d.supplier, `Added supplier ${d.supplier.name}`) },
  'supplier.updated': { describe: (req, d) => entity('supplier', d.supplier, `Edited supplier ${d.supplier.name}`) },
  'supplier.archived': { describe: (req, d) => entity('supplier', d.supplier, `Archived supplier ${d.supplier.name}`) },
  'supplier.restored': { describe: (req, d) => entity('supplier', d.supplier, `Restored supplier ${d.supplier.name}`) },
  'supplier.payment_made': { describe: (req, d) => entity('supplier', d.supplier, `Paid ${formatINR(d.payment.amount)} to ${d.supplier.name}`) },

  // ---- Purchasing
  'purchase.created': { describe: (req, d) => entity('purchase', d.purchase, `Created purchase order ${d.purchase.number} (${formatINR(d.purchase.total)})`) },
  'purchase.updated': { describe: (req, d) => entity('purchase', d.purchase, `Edited purchase order ${d.purchase.number}`) },
  'purchase.received': { describe: (req, d) => entity('purchase', d.purchase, `Received goods for purchase order ${d.purchase.number}`) },
  'purchase.cancelled': { describe: (req, d) => entity('purchase', d.purchase, `Cancelled purchase order ${d.purchase.number}`) },

  // ---- Sales
  'order.created': {
    describe: (req, d) => entity('order', d.order, `Made order ${d.order.number} for ${person(d.order.customer)}, ${formatINR(d.order.total)}`),
    notify: async (user, d) => {
      // The owner hears about sales other people make. Their own sales need no alert.
      if (user.role !== ROLES.OWNER) {
        await createNotification(user.business, {
          audience: 'owner',
          type: 'order_created',
          title: `New order ${d.order.number}`,
          body: `${user.name} sold ${formatINR(d.order.total)}${d.order.customer ? ` to ${d.order.customer.name}` : ' to a walk-in customer'}`,
          link: `/app/orders/${d.order.id}`,
        });
      }
      await notifyLowStock(user.business, d.order.items.map((item) => ({ product: item.product, quantity: item.quantity })));
    },
  },
  'order.cancelled': { describe: (req, d) => entity('order', d.order, `Cancelled order ${d.order.number}`) },

  // ---- Settings and team
  'business.updated': { describe: (req, d) => entity('business', d.business, 'Changed business settings') },
  'team.created': { describe: (req, d) => entity('team', d.member, `Added staff member ${d.member.name}`) },
  'team.renamed': { describe: (req, d) => entity('team', d.member, `Renamed staff member to ${d.member.name}`) },
  'team.deactivated': { describe: (req, d) => entity('team', d.member, `Deactivated staff member ${d.member.name}`) },
  'team.activated': { describe: (req, d) => entity('team', d.member, `Reactivated staff member ${d.member.name}`) },
  'team.password_reset': { describe: (req, d) => entity('team', d.member, `Changed the password of ${d.member.name}`) },
};
