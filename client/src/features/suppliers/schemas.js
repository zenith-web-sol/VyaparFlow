import { z } from 'zod';
import { rupeesToPaise } from '@/lib/utils';

// Mirrors server/src/validators/supplier.validators.js. The server checks again.

const money = z.string().trim().superRefine((value, ctx) => {
  if (!value) return;
  const paise = rupeesToPaise(value);
  if (paise === null) ctx.addIssue({ code: 'custom', message: 'Enter an amount like 5000 or 5000.50' });
  else if (paise > 100_000_000_000) ctx.addIssue({ code: 'custom', message: 'Amount is too large' });
});

export const supplierFormSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'Name is too long'),
  company: z.string().trim().max(100, 'Company name is too long'),
  phone: z.string().trim().refine((v) => v === '' || /^\+?[\d\s-]{7,15}$/.test(v), 'Enter a valid phone number'),
  email: z.string().trim().refine((v) => v === '' || z.string().email().safeParse(v).success, 'Enter a valid email address'),
  gstin: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/i.test(v), 'Enter a valid 15-character GSTIN'),
  line1: z.string().trim().max(150, 'Address is too long'),
  city: z.string().trim().max(60, 'City is too long'),
  state: z.string().trim().max(60, 'State is too long'),
  pincode: z.string().trim().max(12, 'PIN code is too long'),
  notes: z.string().trim().max(500, 'Notes must be at most 500 characters'),
  openingBalance: money,
});

export function supplierToFormValues(supplier) {
  return {
    name: supplier?.name ?? '',
    company: supplier?.company ?? '',
    phone: supplier?.phone ?? '',
    email: supplier?.email ?? '',
    gstin: supplier?.gstin ?? '',
    line1: supplier?.address?.line1 ?? '',
    city: supplier?.address?.city ?? '',
    state: supplier?.address?.state ?? '',
    pincode: supplier?.address?.pincode ?? '',
    notes: supplier?.notes ?? '',
    openingBalance: '',
  };
}

export function toPayload(values, { create }) {
  const payload = {
    name: values.name,
    company: values.company,
    phone: values.phone,
    email: values.email,
    gstin: values.gstin.toUpperCase(),
    address: { line1: values.line1, city: values.city, state: values.state, pincode: values.pincode },
    notes: values.notes,
  };
  if (create && values.openingBalance) payload.openingBalance = rupeesToPaise(values.openingBalance);
  return payload;
}
