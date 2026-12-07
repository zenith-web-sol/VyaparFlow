import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as analyticsService from '../services/analytics.service.js';

export const dashboard = asyncHandler(async (req, res) => {
  sendSuccess(res, await analyticsService.getDashboard(req.user, req.query));
});
export const analytics = asyncHandler(async (req, res) => {
  sendSuccess(res, await analyticsService.getAnalytics(req.user, req.query));
});
