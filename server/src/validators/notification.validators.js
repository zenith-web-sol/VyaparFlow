import { z } from 'zod';
import { objectId } from './common.validators.js';

export const listNotificationsQuery = z.object({ limit: z.coerce.number().int().min(1).max(50).default(20) });

export const markReadSchema = z
  .object({
    ids: z.array(objectId).min(1).max(100).optional(),
    all: z.literal(true).optional(),
  })
  .refine((value) => Boolean(value.ids) !== Boolean(value.all), 'Send either ids or all');
