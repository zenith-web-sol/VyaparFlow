import { api } from '@/lib/api';

// params: { page, limit, group, actor, from, to }
export const listActivity = (params, config) => api.get('/activity', { params, ...config }).then((r) => r.data.data);
