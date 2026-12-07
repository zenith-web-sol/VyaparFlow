import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as notificationService from '../services/notification.service.js';

export const list = asyncHandler(async (req, res) => {
  sendSuccess(res, await notificationService.listNotifications(req.user, req.query));
});
export const markRead = asyncHandler(async (req, res) => {
  sendSuccess(res, await notificationService.markRead(req.user, req.body));
});
