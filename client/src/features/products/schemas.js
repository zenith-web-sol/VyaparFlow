import { z } from 'zod';
import { rupeesToPaise, paiseToRupees } from '@/lib/utils';

// Mirrors server/src/validators/product.validators.js for instant feedback.
// The server validates everything again; this is for convenience only.
// Form fields are text. toPayload() converts them to what the API expects.

const MAX_PAISE = 10_000_000_000;

const price = (label, required) =>
  z.string().trim().superRefine((value, ctx) => {
    if (!value) {
      if (required) ctx.addIssue({ code: 'custom', message: `${label} is required` });
      return;
    }
    const paise = rupeesToPaise(value);
    if (paise === null) ctx.addIssue({ code: 'custom', message: 'Enter an amount like 120 or 120.50' });
    else if (paise > MAX_PAISE) ctx.addIssue({ code: 'custom', message: `${label} is too large` });
  });

const wholeNumber = (label) => z.string().trim().regex(/^\d{1,10}$/, `${label} must be a whole number, 0 or more`);

const taxRate = z.string().trim().superRefine((value, ctx) => {
  if (!value) return; // blank = use the business default
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(value) || Number(value) > 100) {
    ctx.addIssue({ code: 'custom', message: 'Enter a rate between 0 and 100' });
  }
});

export const productFormSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120, 'Name is too long'),
  sku: z
    .string()
    .trim()
    .min(1, 'SKU is required')
    .max(40, 'SKU must be at most 40 characters')
    .regex(/^[A-Za-z0-9._\-/]+$/, 'Use letters, numbers and . _ - /'),
  category: z.string(), // "" means no category
  unit: z.string().trim().min(1, 'Unit is required').max(20, 'Unit is too long'),
  sellingPrice: price('Selling price', true),
  costPrice: price('Cost price', false),
  taxRate,
  stock: wholeNumber('Opening stock'),
  lowStockThreshold: wholeNumber('Low stock level'),
  description: z.string().trim().max(1000, 'Description must be at most 1000 characters'),
});

export function productToFormValues(product) {
  return {
    name: product?.name ?? '',
    sku: product?.sku ?? '',
    category: product?.category?.id ?? '',
    unit: product?.unit ?? 'pcs',
    sellingPrice: product ? paiseToRupees(product.sellingPrice) : '',
    costPrice: product && product.costPrice ? paiseToRupees(product.costPrice) : '',
    taxRate: product?.taxRate != null ? String(product.taxRate) : '',
    stock: String(product?.stock ?? 0),
    lowStockThreshold: String(product?.lowStockThreshold ?? 0),
    description: product?.description ?? '',
  };
}

// Stock is sent only when creating. Editing never changes stock (the server
// would ignore it anyway).
export function toPayload(values, { create }) {
  const payload = {
    name: values.name,
    sku: values.sku,
    category: values.category || null,
    unit: values.unit,
    sellingPrice: rupeesToPaise(values.sellingPrice),
    costPrice: values.costPrice ? rupeesToPaise(values.costPrice) : 0,
    taxRate: values.taxRate === '' ? null : Number(values.taxRate),
    lowStockThreshold: Number(values.lowStockThreshold),
    description: values.description,
  };
  if (create) payload.stock = Number(values.stock);
  return payload;
}
