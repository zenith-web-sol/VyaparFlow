import { Server } from 'socket.io';
import User from '../models/User.js';
import { ROLES } from '../constants/roles.js';
import { env } from '../config/env.js';
import { verifyAccessToken } from '../utils/tokens.js';

// Live updates over Socket.IO.
//
// Who may connect: only someone with a valid access token, sent in the handshake
// (socket.handshake.auth.token), never in the URL. The user is re-read from the
// database, so a deactivated person cannot connect.
//
// Who hears what: each connection joins rooms built from the SERVER's knowledge of
// the user (their business and role), never from anything the browser says:
//   business:<id>        everyone in that business
//   business:<id>:owner  the owner(s) only
// So one business can never receive another business's events.

let io = null;

export const roomFor = (business, audience = 'all') =>
  audience === ROLES.OWNER || audience === 'owner' ? `business:${business}:owner` : `business:${business}`;

export function initRealtime(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: env.clientOrigins, credentials: true },
    // The REST API is the source of truth; a live connection only says "something new".
    serveClient: false,
    // The browser never sends us data over the socket, so refuse anything large.
    maxHttpBufferSize: 10_000,
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (typeof token !== 'string' || !token) return next(new Error('Authentication required'));
      const payload = verifyAccessToken(token);
      const user = await User.findById(payload.sub).select('business role isActive').lean();
      if (!user || !user.isActive) return next(new Error('Account not found or deactivated'));
      socket.data.user = { id: String(user._id), business: String(user.business), role: user.role };
      return next();
    } catch {
      return next(new Error('Invalid or expired access token'));
    }
  });

  io.on('connection', (socket) => {
    const { business, role } = socket.data.user;
    socket.join(roomFor(business, 'all'));
    if (role === ROLES.OWNER) socket.join(roomFor(business, 'owner'));
  });

  return io;
}

// Safe to call when Socket.IO is not running (tests, scripts): it does nothing.
export function emitToBusiness(business, audience, event, payload) {
  if (!io) return;
  io.to(roomFor(String(business), audience)).emit(event, payload);
}

// Closes every live connection of one user (used when they are deactivated).
export function disconnectUser(userId) {
  if (!io) return;
  for (const socket of io.sockets.sockets.values()) {
    if (socket.data.user?.id === String(userId)) socket.disconnect(true);
  }
}

export async function closeRealtime() {
  if (!io) return;
  const current = io;
  io = null;
  await new Promise((resolve) => current.close(resolve));
}
