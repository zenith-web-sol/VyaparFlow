import { api } from '@/lib/api';

const unwrap = (response) => response.data.data;

// Returns { product, movement }.
export const adjustStock = (productId, payload) =>
  api.post(`/products/${productId}/stock-adjustments`, payload).then(unwrap);

// params: { productId, page, limit }
export const listProductMovements = ({ productId, ...params }, config) =>
  api.get(`/products/${productId}/stock-movements`, { params, ...config }).then(unwrap);

// The whole business: params { page, limit, type, direction }
export const listMovements = (params, config) => api.get('/stock-movements', { params, ...config }).then(unwrap);
