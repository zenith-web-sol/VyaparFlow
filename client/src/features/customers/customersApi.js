import { api } from '@/lib/api';

const unwrap = (response) => response.data.data;

// Returns { items, pagination, summary }.
export const listCustomers = (params, config) => api.get('/customers', { params, ...config }).then(unwrap);
export const getCustomer = (id) => api.get(`/customers/${id}`).then(unwrap).then((data) => data.customer);
export const createCustomer = (payload) => api.post('/customers', payload).then(unwrap).then((data) => data.customer);
export const updateCustomer = (id, payload) =>
  api.patch(`/customers/${id}`, payload).then(unwrap).then((data) => data.customer);
export const archiveCustomer = (id) => api.delete(`/customers/${id}`).then(unwrap).then((data) => data.customer);
export const restoreCustomer = (id) => api.post(`/customers/${id}/restore`).then(unwrap).then((data) => data.customer);

// Returns { customer, payment }.
export const recordPayment = (id, payload) => api.post(`/customers/${id}/payments`, payload).then(unwrap);
// params: { customerId, page, limit }
export const listPayments = ({ customerId, ...params }, config) =>
  api.get(`/customers/${customerId}/payments`, { params, ...config }).then(unwrap);
