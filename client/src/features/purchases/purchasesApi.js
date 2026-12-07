import { api } from '@/lib/api';

const unwrap = (response) => response.data.data;
const purchase = (response) => unwrap(response).purchase;

export const listPurchases = (params, config) => api.get('/purchases', { params, ...config }).then(unwrap);
export const getPurchase = (id) => api.get(`/purchases/${id}`).then(purchase);
export const createPurchase = (payload) => api.post('/purchases', payload).then(purchase);
export const updatePurchase = (id, payload) => api.put(`/purchases/${id}`, payload).then(purchase);
export const receivePurchase = (id) => api.post(`/purchases/${id}/receive`).then(purchase);
export const cancelPurchase = (id) => api.post(`/purchases/${id}/cancel`).then(purchase);
