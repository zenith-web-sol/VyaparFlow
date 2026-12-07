import { api } from '@/lib/api';

const unwrap = (response) => response.data.data;

// Returns { items, pagination, summary }.
export const listSuppliers = (params, config) => api.get('/suppliers', { params, ...config }).then(unwrap);
export const getSupplier = (id) => api.get(`/suppliers/${id}`).then(unwrap).then((data) => data.supplier);
export const createSupplier = (payload) => api.post('/suppliers', payload).then(unwrap).then((data) => data.supplier);
export const updateSupplier = (id, payload) =>
  api.patch(`/suppliers/${id}`, payload).then(unwrap).then((data) => data.supplier);
export const archiveSupplier = (id) => api.delete(`/suppliers/${id}`).then(unwrap).then((data) => data.supplier);
export const restoreSupplier = (id) => api.post(`/suppliers/${id}/restore`).then(unwrap).then((data) => data.supplier);

// Returns { supplier, payment }.
export const recordPayment = (id, payload) => api.post(`/suppliers/${id}/payments`, payload).then(unwrap);
// params: { supplierId, page, limit }
export const listPayments = ({ supplierId, ...params }, config) =>
  api.get(`/suppliers/${supplierId}/payments`, { params, ...config }).then(unwrap);
