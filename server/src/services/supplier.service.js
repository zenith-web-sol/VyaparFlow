import mongoose from 'mongoose';
import Supplier from '../models/Supplier.js';
import Payment from '../models/Payment.js';
import { ApiError } from '../utils/ApiError.js';
import { formatINR } from '../utils/money.js';

// Suppliers are owner-only (the routes enforce it) and every query is scoped by
// user.business.

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function findOwned(user, id) {
  const supplier = await Supplier.findOne({ _id: id, business: user.business });
  if (!supplier) throw ApiError.notFound('Supplier not found');
  return supplier;
}

const SORTS = { name: { name: 1 }, newest: { createdAt: -1 }, balance_desc: { balance: -1, name: 1 } };

export async function listSuppliers(user, { page, limit, search, status, hasBalance, sort }) {
  const filter = { business: user.business };
  if (status === 'active') filter.isActive = true;
  if (status === 'archived') filter.isActive = false;
  if (hasBalance === true) filter.balance = { $gt: 0 };
  if (hasBalance === false) filter.balance = 0;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: pattern }, { company: pattern }, { phone: pattern }, { email: pattern }];
  }

  const [suppliers, total, owed] = await Promise.all([
    Supplier.find(filter)
      .collation({ locale: 'en', strength: 2 })
      .sort(SORTS[sort])
      .skip((page - 1) * limit)
      .limit(limit),
    Supplier.countDocuments(filter),
    Supplier.aggregate([
      { $match: { business: user.business, isActive: true, balance: { $gt: 0 } } },
      { $group: { _id: null, totalPayable: { $sum: '$balance' }, suppliersOwed: { $sum: 1 } } },
    ]),
  ]);

  return {
    items: suppliers.map((supplier) => supplier.toJSON()),
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    summary: { totalPayable: owed[0]?.totalPayable ?? 0, suppliersOwed: owed[0]?.suppliersOwed ?? 0 },
  };
}

export async function getSupplier(user, id) {
  return (await findOwned(user, id)).toJSON();
}

export async function createSupplier(user, input) {
  const { openingBalance, ...rest } = input;
  const supplier = await Supplier.create({ ...rest, balance: openingBalance ?? 0, business: user.business });
  return supplier.toJSON();
}

export async function updateSupplier(user, id, input) {
  const supplier = await findOwned(user, id);
  supplier.set(input);
  await supplier.save();
  return supplier.toJSON();
}

export async function setArchived(user, id, archived) {
  const supplier = await findOwned(user, id);
  supplier.isActive = !archived;
  await supplier.save();
  return supplier.toJSON();
}

// Record money you paid a supplier. The balance drops and a payment row is added,
// in one transaction. The "balance must be at least the amount" condition sits in
// the same update, so two payments at once cannot take the balance below zero.
export async function recordPayment(user, supplierId, { amount, method, note }) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      const supplier = await Supplier.findOneAndUpdate(
        { _id: supplierId, business: user.business, balance: { $gte: amount } },
        { $inc: { balance: -amount } },
        { new: true, session }
      );
      if (!supplier) {
        const current = await Supplier.findOne({ _id: supplierId, business: user.business }).select('balance').session(session).lean();
        if (!current) throw ApiError.notFound('Supplier not found');
        throw ApiError.conflict(
          current.balance === 0
            ? 'You do not owe this supplier anything'
            : `You only owe this supplier ${formatINR(current.balance)}, so you cannot pay ${formatINR(amount)}`
        );
      }
      const [payment] = await Payment.create(
        [{ business: user.business, supplier: supplier._id, amount, method, note: note || undefined, createdBy: user.id }],
        { session }
      );
      result = { supplier, payment };
    });
    return { supplier: result.supplier.toJSON(), payment: result.payment.toJSON() };
  } finally {
    await session.endSession();
  }
}

export async function listPayments(user, supplierId, { page, limit }) {
  await findOwned(user, supplierId); // 404 for someone else's supplier
  const filter = { business: user.business, supplier: supplierId };
  const [rows, total] = await Promise.all([
    Payment.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('createdBy', 'name'),
    Payment.countDocuments(filter),
  ]);
  return {
    items: rows.map((row) => row.toJSON()),
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  };
}
