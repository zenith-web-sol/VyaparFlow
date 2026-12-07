import { api } from '@/lib/api';

const unwrap = (response) => response.data.data;

export const listTeam = (params, config) => api.get('/team', config).then(unwrap); // { items }
export const createStaff = (payload) => api.post('/team', payload).then(unwrap).then((d) => d.member);
export const renameStaff = (id, payload) => api.patch(`/team/${id}`, payload).then(unwrap).then((d) => d.member);
export const deactivateStaff = (id) => api.post(`/team/${id}/deactivate`).then(unwrap).then((d) => d.member);
export const activateStaff = (id) => api.post(`/team/${id}/activate`).then(unwrap).then((d) => d.member);
export const resetStaffPassword = (id, payload) => api.post(`/team/${id}/reset-password`, payload).then(unwrap);
