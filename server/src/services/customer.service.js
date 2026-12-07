import mongoose from 'mongoose';
import Customer from '../models/Customer.js';
import Payment from '../models/Payment.js';
import { formatINR } from '../utils/money.js';
import { ROLES } from '../constants/roles.js';
import { ApiError } from '../utils/ApiError.js';

// Every query is scoped by user.business (see product.service.js).

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function findOwned(user, id) {
  const customer = await Customer.findOne({ _id: id, business: user.business });
  if (!customer) throw ApiError.notFound('Customer not found');
  return customer;
}

// Staff can add and edit customers (they serve people at the counter), but
// money limits are the owner's call.
function assertOwnerForMoneyFields(user, input) {
  if (user.role === ROLES.OWNER) return;
  if (input.creditLimit !== undefined || input.openingBalance !== undefined) {
    throw ApiError.forbidden('Only the owner can set credit limits and opening balances');
  }
}

const SORTS = {
  name: { name: 1 },
  newest: { createdAt: -1 },
  balance_desc: { balance: -1, name: 1 },
};

export async function listCustomers(user, { page, limit, search, status, hasBalance, sort }) {
  const filter = { business: user.business };
  if (status === 'active') filter.isActive = true;
  if (status === 'archived') filter.isActive = false;
  if (hasBalance === true) filter.balance = { $gt: 0 };
  if (hasBalance === false) filter.balance = 0;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: pattern }, { company: pattern }, { phone: pattern }, { email: pattern }];
  }

  const [customers, total, owed] = await Promise.all([
    Customer.find(filter)
      .collation({ locale: 'en', strength: 2 })
      .sort(SORTS[sort])
      .skip((page - 1) * limit)
      .limit(limit),
    Customer.countDocuments(filter),
    // Whole-business figure (ignores the search and filters): all money owed by active customers.
    Customer.aggregate([
      { $match: { business: user.business, isActive: true, balance: { $gt: 0 } } },
      { $group: { _id: null, totalOutstanding: { $sum: '$balance' }, customersOwing: { $sum: 1 } } },
    ]),
  ]);

  return {
    items: customers.map((customer) => customer.toJSON()),
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    summary: {
      totalOutstanding: owed[0]?.totalOutstanding ?? 0,
      customersOwing: owed[0]?.customersOwing ?? 0,
    },
  };
}

export async function getCustomer(user, id) {
  return (await findOwned(user, id)).toJSON();
}

export async function createCustomer(user, input) {
  assertOwnerForMoneyFields(user, input);
  const { openingBalance, ...rest } = input;
  const customer = await Customer.create({
    ...rest,
    balance: openingBalance ?? 0,
    business: user.business,
  });
  return customer.toJSON();
}

export async function updateCustomer(user, id, input) {
  assertOwnerForMoneyFields(user, input);
  const customer = await findOwned(user, id);
  customer.set(input);
  await customer.save();
  return customer.toJSON();
}

export async function setArchived(user, id, archived) {
  const customer = await findOwned(user, id);
  customer.isActive = !archived;
  await customer.save();
  return customer.toJSON();
}

// Money a customer paid you. The balance can never go below zero, and the check
// is part of the update itself, so two payments at once cannot overpay.
export async function recordPayment(user, customerId, { amount, method, note }) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      const customer = await Customer.findOneAndUpdate(
        { _id: customerId, business: user.business, balance: { $gte: amount } },
        { $inc: { balance: -amount } },
        { new: true, session }
      );
      if (!customer) {
        const current = await Customer.findOne({ _id: customerId, business: user.business }).select('balance').session(session).lean();
        if (!current) throw ApiError.notFound('Customer not found');
        throw ApiError.conflict(
          current.balance === 0
            ? 'This customer does not owe you anything'
            : `This customer only owes ${formatINR(current.balance)}, so you cannot take ${formatINR(amount)}`
        );
      }
      const [payment] = await Payment.create(
        [{ business: user.business, customer: customer._id, amount, method, note: note || undefined, createdBy: user.id }],
        { session }
      );
      result = { customer, payment };
    });
    return { customer: result.customer.toJSON(), payment: result.payment.toJSON() };
  } finally {
    await session.endSession();
  }
}

export async function listPayments(user, customerId, { page, limit }) {
  await findOwned(user, customerId);
  const filter = { business: user.business, customer: customerId };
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
