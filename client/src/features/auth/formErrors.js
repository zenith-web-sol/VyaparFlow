import { getErrorMessage } from '@/lib/api';

// Shows a failed API call on the right place in the form:
//  - 400 with field details  -> under the matching field
//  - 409 (email already used) -> under the email field
//  - anything else            -> in the banner at the top of the form
export function applyServerErrors(error, setError, setFormError) {
  const response = error.response;

  if (response?.status === 409) {
    setError('email', { type: 'server', message: response.data.message });
    return;
  }

  const details = response?.data?.details;
  let placed = false;
  if (Array.isArray(details)) {
    for (const item of details) {
      if (item.field) {
        setError(item.field, { type: 'server', message: item.message });
        placed = true;
      }
    }
  }

  if (!placed) setFormError(getErrorMessage(error));
}
