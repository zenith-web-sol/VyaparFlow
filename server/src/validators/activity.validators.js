import { z } from 'zod';
import { objectId } from './common.validators.js';

export const ACTION_GROUPS = ['product', 'stock', 'category', 'customer', 'supplier', 'purchase', 'order', 'business', 'team'];
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date');

export const listActivityQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  group: z.enum(ACTION_GROUPS).optional(),
  actor: objectId.optional(),
  from: date.optional(),
  to: date.optional(),
});
