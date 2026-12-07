import { z } from 'zod';
import { DEFAULT_TZ, daysBetween, isValidTimeZone } from '../utils/zonedDates.js';

const tz = z
  .string()
  .max(60)
  .refine(isValidTimeZone, 'Unknown time zone')
  .default(DEFAULT_TZ);

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date')
  .refine((value) => !Number.isNaN(new Date(`${value}T00:00:00Z`).getTime()), 'Enter a valid date');

export const dashboardQuery = z.object({ tz });

export const analyticsQuery = z
  .object({ from: date.optional(), to: date.optional(), tz })
  .refine((q) => Boolean(q.from) === Boolean(q.to), { message: 'Send both from and to, or neither', path: ['from'] })
  .refine((q) => !q.from || !q.to || q.from <= q.to, { message: 'The start date must not be after the end date', path: ['from'] })
  .refine((q) => !q.from || !q.to || daysBetween(q.from, q.to) <= 365, { message: 'Choose a range of at most 366 days', path: ['to'] });
