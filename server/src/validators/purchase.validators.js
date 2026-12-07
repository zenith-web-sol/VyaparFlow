import { z } from 'zod';
import { objectId } from './common.validators.js';
import { PO_STATUSES } from '../models/PurchaseOrder.js';

const item = z.object({
  product: objectId,
  quantity: z
    .number({ required_error: 'Quantity is required', invalid_type_error: 'Quantity must be a number' })
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(1_000_000, 'Quantity is too large'),
  // Cost per unit in paise. The tax rate is NOT accepted from the client: the
  // server takes it from the product (or the business default).
  unitCost: z
    .number({ required_error: 'Unit cost is required', invalid_type_error: 'Unit cost must be a number' })
    .int('Unit cost must be a whole number of paise')
    .min(0, 'Unit cost cannot be negative')
    .max(1_000_000_000, 'Unit cost is too large'),
});

// Used for both creating and editing (an edit sends the full order again).
export const purchaseSchema = z.object({
  supplier: objectId,
  items: z.array(item).min(1, 'Add at least one product').max(100, 'An order can have at most 100 products'),
  expectedDate: z
    .union([
      z.literal(''),
      z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date')
        .refine((value) => !Number.isNaN(new Date(`${value}T00:00:00Z`).getTime()), 'Enter a valid date'),
    ])
    .optional(),
  notes: z.string().trim().max(500, 'Notes must be at most 500 characters').optional(),
});

export const listPurchasesQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(PO_STATUSES).optional(),
  supplier: objectId.optional(),
  search: z.string().trim().max(30).optional(), // order number
});
