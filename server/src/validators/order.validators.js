import { z } from 'zod';
import { objectId } from './common.validators.js';
import { PAYMENT_METHODS } from '../models/Payment.js';
import { ORDER_STATUSES } from '../models/Order.js';

// The client sends WHAT is sold and how much. Prices, tax and totals are never
// accepted from the client: the server takes them from the product records.
const item = z.object({
  product: objectId,
  quantity: z
    .number({ required_error: 'Quantity is required', invalid_type_error: 'Quantity must be a number' })
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(1_000_000, 'Quantity is too large'),
});

export const orderSchema = z.object({
  // "" or missing = walk-in customer
  customer: z.union([z.literal(''), objectId]).optional(),
  items: z.array(item).min(1, 'Add at least one product').max(100, 'An order can have at most 100 products'),
  amountPaid: z
    .number({ invalid_type_error: 'Amount paid must be a number' })
    .int('Amount paid must be a whole number of paise')
    .min(0, 'Amount paid cannot be negative')
    .max(100_000_000_000, 'Amount paid is too large')
    .default(0),
  // true = the customer pays the whole total (the server knows the total; the
  // browser only shows an estimate). Overrides amountPaid.
  payInFull: z.boolean().optional(),
  paymentMethod: z.enum(PAYMENT_METHODS, { invalid_type_error: 'Choose a payment method' }).optional(),
  notes: z.string().trim().max(500, 'Notes must be at most 500 characters').optional(),
});

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date');

export const listOrdersQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(ORDER_STATUSES).optional(),
  customer: objectId.optional(),
  search: z.string().trim().max(30).optional(), // order number
  from: date.optional(),
  to: date.optional(),
});
