import { z } from 'zod';

// Mirrors server/src/validators/team.validators.js. The server validates again.
const name = z.string().trim().min(2, 'Name must be at least 2 characters').max(80, 'Name is too long');
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/\d/, 'Password must contain at least one number');

export const addStaffSchema = z.object({
  name,
  email: z.string().trim().toLowerCase().min(1, 'Email is required').email('Enter a valid email address'),
  password,
});
export const renameSchema = z.object({ name });
export const resetPasswordSchema = z.object({ password });
