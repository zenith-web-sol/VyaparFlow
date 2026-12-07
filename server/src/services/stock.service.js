import mongoose from 'mongoose';
import Product from '../models/Product.js';
import StockMovement from '../models/StockMovement.js';
import { MAX_STOCK, MOVEMENT_TYPES } from '../constants/stock.js';
import { ApiError } from '../utils/ApiError.js';

// The rule of this file: Product.stock and the ledger change TOGETHER or not at
// all. Both writes happen in one transaction (like registration in M2).

// Used when a product is created with stock already on the shelf. Must be called
// inside the same transaction that saves the product.
export async function recordOpeningStock(product, userId, session) {
  if (product.stock <= 0) return;
  await StockMovement.create(
    [
      {
        business: product.business,
        product: product._id,
        type: MOVEMENT_TYPES.OPENING,
        quantityChange: product.stock,
        stockAfter: product.stock,
        reason: 'opening',
        createdBy: userId,
      },
    ],
    { session }
  );
}

// Add or remove stock by hand (a delivery arrived, goods were damaged, ...).
//
// Removing uses ONE conditional update: "take N away, but only if at least N
// are there". The database checks and changes the number in a single step, so
// two people removing at the same moment can never push stock below zero. (A
// "read the number, then write it back" approach would let both succeed.)
export async function adjustStock(user, productId, { direction, quantity, reason, note }) {
  const delta = direction === 'in' ? quantity : -quantity;
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      const filter = { _id: productId, business: user.business };
      if (delta < 0) filter.stock = { $gte: quantity };

      const product = await Product.findOneAndUpdate(filter, { $inc: { stock: delta } }, { new: true, session });

      if (!product) {
        // Work out which problem it was, to give a useful message.
        const current = await Product.findOne({ _id: productId, business: user.business })
          .select('stock unit')
          .session(session)
          .lean();
        if (!current) throw ApiError.notFound('Product not found');
        throw ApiError.conflict(`Only ${current.stock} ${current.unit} in stock, so you cannot remove ${quantity}`);
      }
      if (product.stock > MAX_STOCK) {
        throw ApiError.badRequest(`Stock cannot be more than ${MAX_STOCK.toLocaleString('en-IN')}`);
      }

      const [movement] = await StockMovement.create(
        [
          {
            business: user.business,
            product: product._id,
            type: MOVEMENT_TYPES.ADJUSTMENT,
            quantityChange: delta,
            stockAfter: product.stock,
            reason,
            note: note || undefined,
            createdBy: user.id,
          },
        ],
        { session }
      );
      result = { product, movement };
    });
    return { product: result.product.toJSON(), movement: result.movement.toJSON() };
  } finally {
    await session.endSession();
  }
}

// History, newest first. Always limited to the caller's business.
export async function listMovements(user, { page, limit, product, type, direction }) {
  const filter = { business: user.business };
  if (product) {
    // Check the product is yours first, so asking about someone else's gives 404.
    const owned = await Product.exists({ _id: product, business: user.business });
    if (!owned) throw ApiError.notFound('Product not found');
    filter.product = product;
  }
  if (type) filter.type = type;
  if (direction) filter.quantityChange = direction === 'in' ? { $gt: 0 } : { $lt: 0 };

  const [rows, total] = await Promise.all([
    StockMovement.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('product', 'name sku unit')
      .populate('createdBy', 'name'),
    StockMovement.countDocuments(filter),
  ]);

  return {
    items: rows.map((row) => row.toJSON()),
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  };
}
