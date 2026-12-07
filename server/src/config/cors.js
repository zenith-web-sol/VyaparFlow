import { env } from './env.js';

// Only exact origins from CLIENT_ORIGINS are allowed. `credentials: true` is
// required so the browser can send the httpOnly refresh cookie (used from M2).
export const corsOptions = {
  origin(origin, callback) {
    // Allow non-browser tools (curl, Postman, tests) that send no Origin header.
    if (!origin || env.clientOrigins.includes(origin)) return callback(null, true);
    return callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};
