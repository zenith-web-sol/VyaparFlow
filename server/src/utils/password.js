import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';

// Same cost as auth.service.js: 12 rounds in production, 4 in tests so they stay fast.
const ROUNDS = env.NODE_ENV === 'test' ? 4 : 12;
export const hashPassword = (password) => bcrypt.hash(password, ROUNDS);
