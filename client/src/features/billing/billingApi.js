import { api } from '@/lib/api';

const unwrap = (response) => response.data.data;

export const getBilling = (params, config) => api.get('/billing', config).then(unwrap);
export const startCheckout = (payload) => api.post('/billing/checkout', payload).then(unwrap);
export const verifyPayment = (payload) => api.post('/billing/verify', payload).then(unwrap);
export const listPayments = (params, config) => api.get('/billing/payments', config).then(unwrap);

export async function downloadReceipt(id, number) {
  let response;
  try {
    response = await api.get(`/billing/payments/${id}/receipt`, { responseType: 'blob' });
  } catch (error) {
    const blob = error.response?.data;
    if (blob instanceof Blob) {
      try {
        error.response.data = JSON.parse(await blob.text());
      } catch {
        // keep the generic error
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
  URL.revokeObjectURL(url);
}

// Razorpay's checkout script is loaded only when someone actually pays.
let scriptPromise = null;
export function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(window.Razorpay);
      script.onerror = () => {
        scriptPromise = null;
        reject(new Error('Could not load Razorpay. Check your internet connection.'));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}
