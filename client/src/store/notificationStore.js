import { create } from 'zustand';
import { fetchNotifications, markNotificationsRead } from '@/features/notifications/notificationsApi';

// The bell's data. The server is the source of truth: we load the list when the
// app opens, then add live ones that arrive over the socket.
export const useNotificationStore = create((set, get) => ({
  items: [],
  unread: 0,
  loaded: false,
  failed: false,

  load: async () => {
    try {
      const { items, unread } = await fetchNotifications(20);
      set({ items, unread, loaded: true, failed: false });
    } catch {
      set({ failed: true, loaded: true });
    }
  },

  // A live notification. Ignore it if we already have it (reconnects can repeat).
  receive: (notification) =>
    set((state) =>
      state.items.some((item) => item.id === notification.id)
        ? state
        : { items: [{ ...notification, read: false }, ...state.items].slice(0, 20), unread: state.unread + 1 }
    ),

  markRead: async (ids) => {
    const target = get().items.filter((item) => ids.includes(item.id) && !item.read);
    if (target.length === 0) return;
    set((state) => ({
      items: state.items.map((item) => (ids.includes(item.id) ? { ...item, read: true } : item)),
      unread: Math.max(0, state.unread - target.length),
    }));
    try {
      await markNotificationsRead({ ids });
    } catch {
      get().load(); // put the real state back
    }
  },

  markAllRead: async () => {
    set((state) => ({ items: state.items.map((item) => ({ ...item, read: true })), unread: 0 }));
    try {
      await markNotificationsRead({ all: true });
    } catch {
      get().load();
    }
  },

  reset: () => set({ items: [], unread: 0, loaded: false, failed: false }),
}));
