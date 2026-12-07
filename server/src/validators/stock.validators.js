import { z } from 'zod';
import { objectId } from './common.validators.js';
import { MAX_STOCK, REASONS_IN, REASONS_OUT } from '../constants/stock.js';

// The person says "add" or "remove" and a positive quantity. The server turns
// that into a signed change. The reason must make sense for the direction.
export const adjustStockSchema = z
  .object({
    direction: z.enum(['in', 'out'], { required_error: 'Choose add or remove', invalid_type_error: 'Choose add or remove' }),
    quantity: z
      .number({ required_error: 'Quantity is required', invalid_type_error: 'Quantity must be a number' })
      .int('Quantity must be a whole number')
      .min(1, 'Quantity must be at least 1')
      .max(MAX_STOCK, 'Quantity is too large'),
    reason: z.string({ required_error: 'Choose a reason' }),
    note: z.string().trim().max(300, 'Note must be at most 300 characters').optional(),
  })
  .superRefine((value, ctx) => {
    const allowed = value.direction === 'in' ? REASONS_IN : REASONS_OUT;
    if (!allowed.includes(value.reason)) {
      ctx.addIssue({ code: 'custom', path: ['reason'], message: 'Choose a reason from the list' });
    }
  });

export const listMovementsQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  product: objectId.optional(),
  type: z.enum(['opening', 'adjustment', 'purchase', 'sale', 'sale_cancel']).optional(),
  direction: z.enum(['in', 'out']).optional(),
});
