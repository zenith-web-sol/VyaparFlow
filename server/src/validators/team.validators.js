import { z } from 'zod';
import { email, newPassword } from './auth.validators.js';

const name = z.string({ required_error: 'Name is required' }).trim().min(2, 'Name must be at least 2 characters').max(80);

// The role is never accepted: this API only creates staff.
export const createStaffSchema = z.object({ name, email, password: newPassword });
export const renameStaffSchema = z.object({ name });
export const resetPasswordSchema = z.object({ password: newPassword });
