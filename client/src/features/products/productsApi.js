import { api } from '@/lib/api';

// Thin wrappers around the product and category endpoints.
const unwrap = (response) => response.data.data;

export const listProducts = (params, config) => api.get('/products', { params, ...config }).then(unwrap);
export const createProduct = (payload) => api.post('/products', payload).then(unwrap).then((data) => data.product);
export const updateProduct = (id, payload) =>
  api.patch(`/products/${id}`, payload).then(unwrap).then((data) => data.product);
export const archiveProduct = (id) => api.delete(`/products/${id}`).then(unwrap).then((data) => data.product);
export const restoreProduct = (id) => api.post(`/products/${id}/restore`).then(unwrap).then((data) => data.product);

export const uploadProductImage = (id, file) => {
  const form = new FormData();
  form.append('image', file); // the server expects the field name "image"
  return api.post(`/products/${id}/image`, form).then(unwrap).then((data) => data.product);
};
export const removeProductImage = (id) => api.delete(`/products/${id}/image`).then(unwrap).then((data) => data.product);

export const listCategories = () => api.get('/categories').then(unwrap).then((data) => data.items);
export const createCategory = (name) => api.post('/categories', { name }).then(unwrap).then((data) => data.category);
export const renameCategory = (id, name) =>
  api.patch(`/categories/${id}`, { name }).then(unwrap).then((data) => data.category);
export const deleteCategory = (id) => api.delete(`/categories/${id}`);
