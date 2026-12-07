import { io } from 'socket.io-client';
import { refreshSession } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { useNotificationStore } from '@/store/notificationStore';
import { toast } from '@/store/toastStore';

// One live connection per logged-in session. The REST API stays the source of
// truth: this only tells the page "something new happened".
// Live notifications need a WebSocket, which Vercel cannot proxy. If the API is reached
// through a Vercel rewrite (VITE_API_URL=/api), set VITE_SOCKET_URL to the API's own
// address (https://your-api.onrender.com). Otherwise it is derived from VITE_API_URL.
const url = (import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');

let socket = null;
let retried = false;

export function connectSocket() {
  if (socket) return;
  socket = io(url, {
    // A function, so every (re)connection sends the CURRENT access token.
    auth: (send) => send({ token: useAuthStore.getState().accessToken }),
    transports: ['websocket', 'polling'],
  });

  socket.on('connect', () => {
    retried = false;
    // Catch up on anything missed while we were offline.
    useNotificationStore.getState().load();
  });

  socket.on('notification', (notification) => {
    useNotificationStore.getState().receive(notification);
    toast.info(notification.title);
  });

  // The server refuses expired tokens. Get a fresh one once, then try again.
  socket.on('connect_error', async () => {
    if (!socket || retried || useAuthStore.getState().status !== 'authenticated') return;
    retried = true;
    try {
      await refreshSession();
      socket?.connect();
    } catch {
      /* logged out or offline: the normal login flow takes over */
    }
  });
}

export function disconnectSocket() {
  socket?.close();
  socket = null;
}
