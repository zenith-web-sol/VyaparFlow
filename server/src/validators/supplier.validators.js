import { z } from 'zod';
import { PAYMENT_METHODS } from '../models/Payment.js';

const blankOr = (schema) => z.union([z.literal(''), schema]);
const text = (label, max) => z.string().trim().max(max, `${label} must be at most ${max} characters`);

const paise = (label, min = 0) =>
  z
    .number({ required_error: `${label} is required`, invalid_type_error: `${label} must be a number` })
    .int(`${label} must be a whole number of paise`)
    .min(min, min > 0 ? `${label} must be more than zero` : `${label} cannot be negative`)
    .max(100_000_000_000, `${label} is too large`);

const fields = {
  name: z.string({ required_error: 'Supplier name is required' }).trim().min(2, 'Name must be at least 2 characters').max(100),
  company: text('Company', 100),
  phone: blankOr(z.string().trim().regex(/^\+?[\d\s-]{7,15}$/, 'Enter a valid phone number')),
  email: blankOr(z.string().trim().toLowerCase().email('Enter a valid email address').max(254)),
  gstin: blankOr(
    z.string().trim().toUpperCase().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/, 'Enter a valid 15-character GSTIN')
  ),
  address: z.object({
    line1: text('Address', 150).optional(),
    city: text('City', 60).optional(),
    state: text('State', 60).optional(),
    pincode: text('PIN code', 12).optional(),
  }),
  notes: text('Notes', 500),
};

export const createSupplierSchema = z.object({
  name: fields.name,
  company: fields.company.optional(),
  phone: fields.phone.optional(),
  email: fields.email.optional(),
  gstin: fields.gstin.optional(),
  address: fields.address.optional(),
  notes: fields.notes.optional(),
  openingBalance: paise('Opening balance').optional(),
});

// The balance is never edited here: purchases raise it, payments lower it.
export const updateSupplierSchema = z
  .object({
    name: fields.name,
    company: fields.company,
    phone: fields.phone,
    email: fields.email,
    gstin: fields.gstin,
    address: fields.address,
    notes: fields.notes,
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Send at least one field to change');

export const listSuppliersQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  status: z.enum(['active', 'archived', 'all']).default('active'),
  hasBalance: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  sort: z.enum(['name', 'newest', 'balance_desc']).default('name'),
});

export const paymentSchema = z.object({
  amount: paise('Amount', 1),
  method: z.enum(PAYMENT_METHODS, { required_error: 'Choose a payment method', invalid_type_error: 'Choose a payment method' }),
  note: text('Note', 200).optional(),
});

export const listPaymentsQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});
