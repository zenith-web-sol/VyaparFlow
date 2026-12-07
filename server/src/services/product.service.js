import mongoose from 'mongoose';
import { assertWithinLimit } from './billing.service.js';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import { ROLES } from '../constants/roles.js';
import { ApiError } from '../utils/ApiError.js';
import { saveImage, deleteImage } from './storage.service.js';
import { recordOpeningStock } from './stock.service.js';

// Same rule as categories: every query is scoped by `user.business`.

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Cost price shows how much margin you make, so only the owner sees it.
function present(product, role) {
  const json = product.toJSON();
  if (role !== ROLES.OWNER) delete json.costPrice;
  return json;
}

async function findOwned(user, id) {
  const product = await Product.findOne({ _id: id, business: user.business }).populate('category', 'name');
  if (!product) throw ApiError.notFound('Product not found');
  return product;
}

// A category id is only accepted if it belongs to the SAME business. Without
// this check, someone could attach another business's category by guessing ids.
async function assertCategoryBelongs(businessId, categoryId) {
  if (!categoryId) return;
  const exists = await Category.exists({ _id: categoryId, business: businessId });
  if (!exists) throw ApiError.badRequest('Choose one of your own categories', [{ field: 'category', message: 'Category not found' }]);
}

async function saveOrConflict(product) {
  try {
    await product.save();
  } catch (error) {
    if (error?.code === 11000) {
      throw ApiError.conflict('Another product already uses this SKU', [{ field: 'sku', message: 'This SKU is already in use' }]);
    }
    throw error;
  }
}

const SORTS = {
  name: { name: 1 },
  newest: { createdAt: -1 },
  price_asc: { sellingPrice: 1, name: 1 },
  price_desc: { sellingPrice: -1, name: 1 },
  stock_asc: { stock: 1, name: 1 },
  stock_desc: { stock: -1, name: 1 },
};

export async function listProducts(user, query) {
  const { page, limit, search, category, status, lowStock, sort } = query;

  const filter = { business: user.business };
  if (status === 'active') filter.isActive = true;
  if (status === 'archived') filter.isActive = false;
  if (category === 'none') filter.category = null;
  else if (category) filter.category = category;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: pattern }, { sku: pattern }];
  }
  // "Low" means at or below the product's own warning level (this includes sold out).
  if (lowStock) filter.$expr = { $lte: ['$stock', '$lowStockThreshold'] };

  const [products, total] = await Promise.all([
    Product.find(filter)
      .collation({ locale: 'en', strength: 2 }) // sort names without caring about case
      .sort(SORTS[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('category', 'name'),
    Product.countDocuments(filter),
  ]);

  return {
    items: products.map((product) => present(product, user.role)),
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function getProduct(user, id) {
  return present(await findOwned(user, id), user.role);
}

export async function createProduct(user, input) {
  await assertWithinLimit(user.business, 'products');
  await assertCategoryBelongs(user.business, input.category);

  // The product and its "opening stock" ledger row are saved together.
  const session = await mongoose.startSession();
  let product;
  try {
    await session.withTransaction(async () => {
      product = new Product({ ...input, business: user.business });
      await product.save({ session });
      await recordOpeningStock(product, user.id, session);
    });
  } catch (error) {
    if (error?.code === 11000) {
      throw ApiError.conflict('Another product already uses this SKU', [{ field: 'sku', message: 'This SKU is already in use' }]);
    }
    throw error;
  } finally {
    await session.endSession();
  }

  await product.populate('category', 'name');
  return present(product, user.role);
}

export async function updateProduct(user, id, input) {
  const product = await findOwned(user, id);
  if (input.category !== undefined) await assertCategoryBelongs(user.business, input.category);
  product.set(input);
  await saveOrConflict(product);
  await product.populate('category', 'name');
  return present(product, user.role);
}

export async function setArchived(user, id, archived) {
  const product = await findOwned(user, id);
  product.isActive = !archived;
  await product.save();
  return present(product, user.role);
}

export async function setProductImage(user, id, file) {
  if (!file) throw ApiError.badRequest("Choose an image to upload (form field 'image')");
  const product = await findOwned(user, id);

  const saved = await saveImage(file.buffer, { businessId: String(user.business), folder: 'products' });
  const previous = product.image;
  product.image = saved;
  try {
    await product.save();
  } catch (error) {
    await deleteImage(saved); // do not leave an orphan file behind
    throw error;
  }
  await deleteImage(previous);
  return present(product, user.role);
}

export async function removeProductImage(user, id) {
  const product = await findOwned(user, id);
  const previous = product.image;
  product.image = null;
  await product.save();
  await deleteImage(previous);
  return present(product, user.role);
}
