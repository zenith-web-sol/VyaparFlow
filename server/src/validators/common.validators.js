import { z } from 'zod';

export const objectId = z
  .string({ required_error: 'Id is required' })
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

export const idParams = z.object({ id: objectId });
