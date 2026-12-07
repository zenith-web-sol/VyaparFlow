import { api } from '@/lib/api';

const unwrap = (response) => response.data.data;

export const getDashboard = (params, config) => api.get('/dashboard', { params, ...config }).then(unwrap);
// params: { from, to, tz }
export const getAnalytics = (params, config) => api.get('/analytics', { params, ...config }).then(unwrap);
