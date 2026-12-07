import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../utils/response.js';
import * as teamService from '../services/team.service.js';

export const list = asyncHandler(async (req, res) => {
  sendSuccess(res, await teamService.listTeam(req.user));
});
export const create = asyncHandler(async (req, res) => {
  sendCreated(res, { member: await teamService.createStaff(req.user, req.body) }, 'Staff member added');
});
export const rename = asyncHandler(async (req, res) => {
  sendSuccess(res, { member: await teamService.renameStaff(req.user, req.params.id, req.body) }, 'Name updated');
});
export const deactivate = asyncHandler(async (req, res) => {
  sendSuccess(res, { member: await teamService.setActive(req.user, req.params.id, false) }, 'Staff member deactivated');
});
export const activate = asyncHandler(async (req, res) => {
  sendSuccess(res, { member: await teamService.setActive(req.user, req.params.id, true) }, 'Staff member reactivated');
});
export const resetPassword = asyncHandler(async (req, res) => {
  sendSuccess(res, { member: await teamService.resetPassword(req.user, req.params.id, req.body) }, 'Password changed');
});
