import RefreshSession from '../models/RefreshSession.js';
import User from '../models/User.js';
import { ROLES } from '../constants/roles.js';
import { ApiError } from '../utils/ApiError.js';
import { hashPassword } from '../utils/password.js';
import { sendMail } from '../utils/mailer.js';
import { env } from '../config/env.js';
import { assertWithinLimit } from './billing.service.js';
import { disconnectUser } from '../realtime/realtime.js';

// Team management. Owner-only (routes). Every query is scoped by user.business,
// and only STAFF accounts can be managed here: the owner cannot be deactivated or
// have their password changed through this API.

async function findStaff(user, id) {
  const member = await User.findOne({ _id: id, business: user.business, role: ROLES.STAFF });
  if (!member) throw ApiError.notFound('Staff member not found');
  return member;
}

// Signs the person out everywhere: every refresh token they hold stops working.
const revokeSessions = (userId) => RefreshSession.updateMany({ user: userId, revokedAt: null }, { revokedAt: new Date() });

export async function listTeam(user) {
  const members = await User.find({ business: user.business }).sort({ role: 1, name: 1 }).collation({ locale: 'en', strength: 2 });
  return { items: members.map((member) => member.toJSON()) };
}

export async function createStaff(user, { name, email, password }) {
  if (await User.exists({ email })) {
    throw ApiError.conflict('Someone already has an account with this email', [{ field: 'email', message: 'This email is already in use' }]);
  }
  await assertWithinLimit(user.business, 'staff');
  let member;
  try {
    member = await User.create({ business: user.business, name, email, passwordHash: await hashPassword(password), role: ROLES.STAFF });
  } catch (error) {
    if (error.code === 11000) {
      throw ApiError.conflict('Someone already has an account with this email', [{ field: 'email', message: 'This email is already in use' }]);
    }
    throw error;
  }
  // The password is never emailed: the owner tells the person in person.
  sendMail({
    to: email,
    subject: 'Your VyaparFlow account is ready',
    text: `Hi ${name},\n\n${user.name} added you to their business on VyaparFlow.\nSign in at ${env.clientOrigins[0]}/login with this email address. Ask ${user.name} for your password.\n`,
  });
  return member.toJSON();
}

export async function renameStaff(user, id, { name }) {
  const member = await findStaff(user, id);
  member.name = name;
  await member.save();
  return member.toJSON();
}

export async function setActive(user, id, active) {
  const member = await findStaff(user, id);
  if (active && !member.isActive) await assertWithinLimit(user.business, 'staff');
  member.isActive = active;
  await member.save();
  if (!active) {
    await revokeSessions(member._id);
    disconnectUser(member._id); // closes any live notification connection straight away
  }
  return member.toJSON();
}

export async function resetPassword(user, id, { password }) {
  const member = await findStaff(user, id);
  member.passwordHash = await hashPassword(password);
  await member.save();
  await revokeSessions(member._id); // old logins stop working
  disconnectUser(member._id);
  return member.toJSON();
}
