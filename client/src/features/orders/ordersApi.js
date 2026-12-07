import { api } from '@/lib/api';

const unwrap = (response) => response.data.data;
const order = (response) => unwrap(response).order;

export const listOrders = (params, config) => api.get('/orders', { params, ...config }).then(unwrap);
export const getOrder = (id) => api.get(`/orders/${id}`).then(order);
export const createOrder = (payload) => api.post('/orders', payload).then(order);
export const cancelOrder = (id) => api.post(`/orders/${id}/cancel`).then(order);

// Downloads the invoice PDF. The request needs the login token, so it goes through
// axios (a plain link could not send it) and the file is saved from memory.
export async function downloadInvoice(id, number) {
  let response;
  try {
    response = await api.get(`/orders/${id}/invoice`, { responseType: 'blob' });
  } catch (error) {
    // With a blob response, the server's JSON error arrives as a blob too. Read it so
    // the usual error message works.
    const blob = error.response?.data;
    if (blob instanceof Blob) {
      try {
        error.response.data = JSON.parse(await blob.text());
      } catch {
        // not JSON: keep the generic error
      }
    }
    throw error;
  }
  const url = URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${number}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
