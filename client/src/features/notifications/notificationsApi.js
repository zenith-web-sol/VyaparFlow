import { api } from '@/lib/api';

const unwrap = (response) => response.data.data;

export const fetchNotifications = (limit = 20) => api.get('/notifications', { params: { limit } }).then(unwrap); // { items, unread }
export const markNotificationsRead = (payload) => api.post('/notifications/read', payload).then(unwrap); // { ids } or { all: true }
