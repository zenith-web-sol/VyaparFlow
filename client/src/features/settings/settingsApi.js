import { api } from '@/lib/api';

// Returns the updated business.
export const updateBusiness = (payload) => api.patch('/business', payload).then((response) => response.data.data.business);
