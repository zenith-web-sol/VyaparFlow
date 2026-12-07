import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as ratesService from '../services/rates.service.js';

export const get = asyncHandler(async (_req, res) => {
  res.set('Cache-Control', 'private, max-age=3600');
  sendSuccess(res, await ratesService.getRates());
});
