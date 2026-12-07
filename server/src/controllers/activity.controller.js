import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as activityService from '../services/activity.service.js';

export const list = asyncHandler(async (req, res) => {
  sendSuccess(res, await activityService.listActivity(req.user, req.query));
});
