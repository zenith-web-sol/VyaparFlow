import Category from '../models/Category.js';
import Product from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';

// Every query here starts from `business` (taken from the logged-in user by the
// controller, never from the request body), so one business can never see or
// change another's categories.

const duplicateMessage = 'You already have a category with this name';

async function saveOrConflict(doc) {
  try {
    return await doc.save();
  } catch (error) {
    if (error?.code === 11000) throw ApiError.conflict(duplicateMessage);
    throw error;
  }
}

export async function listCategories(businessId) {
  const [categories, counts] = await Promise.all([
    Category.find({ business: businessId }).sort({ nameKey: 1 }),
    // How many products (including archived) use each category.
    Product.aggregate([
      { $match: { business: businessId, category: { $ne: null } } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]),
  ]);
  const countById = new Map(counts.map((row) => [String(row._id), row.count]));
  return categories.map((category) => ({
    ...category.toJSON(),
    productCount: countById.get(String(category._id)) ?? 0,
  }));
}

export async function createCategory(businessId, { name }) {
  return saveOrConflict(new Category({ business: businessId, name }));
}

export async function updateCategory(businessId, id, { name }) {
  const category = await Category.findOne({ _id: id, business: businessId });
  if (!category) throw ApiError.notFound('Category not found');
  category.name = name;
  return saveOrConflict(category);
}

export async function deleteCategory(businessId, id) {
  const category = await Category.findOne({ _id: id, business: businessId });
  if (!category) throw ApiError.notFound('Category not found');

  const inUse = await Product.countDocuments({ business: businessId, category: id });
  if (inUse > 0) {
    throw ApiError.conflict(
      `${inUse} ${inUse === 1 ? 'product uses' : 'products use'} this category. Move or archive them first`
    );
  }
  await category.deleteOne();
}
