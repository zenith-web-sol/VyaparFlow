import { z } from 'zod';

const blankOr = (schema) => z.union([z.literal(''), schema]);
const text = (label, max) => z.string().trim().max(max, `${label} must be at most ${max} characters`);

// Everything is optional (a PATCH). Blank strings clear optional fields.
export const updateBusinessSchema = z
  .object({
    name: z.string().trim().min(2, 'Business name must be at least 2 characters').max(100, 'Business name is too long'),
    phone: blankOr(z.string().trim().regex(/^\+?[\d\s-]{7,15}$/, 'Enter a valid phone number')),
    email: blankOr(z.string().trim().toLowerCase().email('Enter a valid email address').max(254)),
    // 15-character Indian GST number, for example 22AAAAA0000A1Z5
    taxId: blankOr(
      z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/, 'Enter a valid 15-character GSTIN')
    ),
    address: z
      .object({
        line1: text('Address', 150),
        city: text('City', 60),
        state: text('State', 60),
        pincode: text('PIN code', 12),
      })
      .partial(),
    taxConfig: z
      .object({
        label: z.string().trim().min(1, 'Tax name is required').max(20, 'Tax name must be at most 20 characters'),
        // percentage with up to 2 decimals, e.g. 18 or 12.5
        defaultRate: z
          .number({ invalid_type_error: 'Tax rate must be a number' })
          .min(0, 'Tax rate cannot be negative')
          .max(100, 'Tax rate cannot be more than 100')
          .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-9, 'Use at most 2 decimal places'),
      })
      .partial(),
    invoicePrefix: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{1,10}$/, 'Use 1 to 10 letters, numbers or dashes'),
    invoiceNote: text('Invoice note', 300),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update');
