import { create } from 'zustand';

let nextId = 0;

// Small confirmation messages ("Product added"). They disappear after 5 seconds.
export const useToastStore = create((set, get) => ({
  toasts: [],
  push: (message, type = 'success') => {
    const id = ++nextId;
    set((state) => ({ toasts: [...state.toasts, { id, message, type }] }));
    setTimeout(() => get().dismiss(id), 5000);
  },
  dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
}));

// Use anywhere, no hook needed: toast.success('Saved'), toast.error('Failed')
export const toast = {
  success: (message) => useToastStore.getState().push(message, 'success'),
  error: (message) => useToastStore.getState().push(message, 'error'),
  info: (message) => useToastStore.getState().push(message, 'info'),
};
