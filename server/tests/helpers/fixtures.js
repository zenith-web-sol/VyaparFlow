import request from 'supertest';
import app from '../../src/app.js';
import User from '../../src/models/User.js';
import { ROLES } from '../../src/constants/roles.js';
import { signAccessToken } from '../../src/utils/tokens.js';

// Registers a business through the real API and adds one staff user.
// Returns Authorization headers for the owner and the staff member.
export async function makeBusiness(name, email) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ businessName: name, name: `${name} Owner`, email, password: 'Passw0rdOK' });
  const { business, accessToken } = res.body.data;
  const staff = await User.create({
    business: business.id,
    name: `${name} Staff`,
    email: `staff-${email}`,
    passwordHash: 'x-not-used',
    role: ROLES.STAFF,
  });
  return {
    business,
    owner: { Authorization: `Bearer ${accessToken}` },
    staff: { Authorization: `Bearer ${signAccessToken(staff._id)}` },
  };
}
