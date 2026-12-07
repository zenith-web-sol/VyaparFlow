import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as businessService from '../services/business.service.js';

export const update = asyncHandler(async (req, res) => {
  sendSuccess(res, { business: await businessService.updateBusiness(req.user, req.body) }, 'Settings saved');
});
