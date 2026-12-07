import { z } from 'zod';
import { objectId } from './common.validators.js';

// Prices are sent as whole paise (Rs 120.50 -> 12050). The client converts;
// the server refuses fractions rather than rounding them silently.
const paise = (label) =>
  z
    .number({ required_error: `${label} is required`, invalid_type_error: `${label} must be a number` })
    .int(`${label} must be a whole number of paise`)
    .min(0, `${label} cannot be negative`)
    .max(10_000_000_000, `${label} is too large`);

const count = (label) =>
  z
    .number({ invalid_type_error: `${label} must be a number` })
    .int(`${label} must be a whole number`)
    .min(0, `${label} cannot be negative`)
    .max(1_000_000_000, `${label} is too large`);

const fields = {
  name: z
    .string({ required_error: 'Product name is required' })
    .trim()
    .min(2, 'Product name must be at least 2 characters')
    .max(120),
  sku: z
    .string({ required_error: 'SKU is required' })
    .trim()
    .min(1, 'SKU is required')
    .max(40, 'SKU must be at most 40 characters')
    .regex(/^[A-Za-z0-9._\-/]+$/, 'SKU can only contain letters, numbers and . _ - /')
    .transform((value) => value.toUpperCase()),
  category: objectId.nullable(),
  description: z.string().trim().max(1000, 'Description must be at most 1000 characters'),
  unit: z.string().trim().min(1, 'Unit is required').max(20),
  costPrice: paise('Cost price'),
  sellingPrice: paise('Selling price'),
  taxRate: z.number().min(0, 'Tax rate cannot be negative').max(100, 'Tax rate cannot be over 100').nullable(),
  lowStockThreshold: count('Low stock level'),
};

// "stock" is accepted ONLY here, as the opening stock of a new product.
export const createProductSchema = z.object({
  name: fields.name,
  sku: fields.sku,
  category: fields.category.optional(),
  description: fields.description.optional(),
  unit: fields.unit.default('pcs'),
  costPrice: fields.costPrice.default(0),
  sellingPrice: fields.sellingPrice,
  taxRate: fields.taxRate.optional(),
  stock: count('Opening stock').default(0),
  lowStockThreshold: fields.lowStockThreshold.default(0),
});

// Editing never changes stock (Zod drops unknown keys, so a "stock" field sent
// to this endpoint is ignored). Stock changes go through adjustments in M7.
export const updateProductSchema = z
  .object({
    name: fields.name,
    sku: fields.sku,
    category: fields.category,
    description: fields.description,
    unit: fields.unit,
    costPrice: fields.costPrice,
    sellingPrice: fields.sellingPrice,
    taxRate: fields.taxRate,
    lowStockThreshold: fields.lowStockThreshold,
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Send at least one field to change');

const SORTS = ['name', 'newest', 'price_asc', 'price_desc', 'stock_asc', 'stock_desc'];

export const listProductsQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  category: z.union([objectId, z.literal('none')]).optional(),
  status: z.enum(['active', 'archived', 'all']).default('active'),
  lowStock: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  sort: z.enum(SORTS).default('name'),
});
