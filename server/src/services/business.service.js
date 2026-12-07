import Business from '../models/Business.js';
import { ApiError } from '../utils/ApiError.js';

// Owner-only (route). The business is always the caller's own: user.business.
// invoiceCounter and purchaseOrderCounter are deliberately NOT editable.
export async function updateBusiness(user, input) {
  const business = await Business.findById(user.business);
  if (!business) throw ApiError.notFound('Business not found');

  const { address, taxConfig, ...rest } = input;
  business.set(rest);
  if (address) for (const [key, value] of Object.entries(address)) business.set(`address.${key}`, value);
  if (taxConfig) for (const [key, value] of Object.entries(taxConfig)) business.set(`taxConfig.${key}`, value);
  await business.save();
  return business.toJSON();
}
