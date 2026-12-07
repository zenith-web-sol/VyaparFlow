import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { getErrorMessage } from '@/lib/api';

// Loads a list from the API and keeps it in step with its filters.
//   const list = useApiList(listProducts, { page, search });
//   list.data / list.loading / list.error / list.reload()
// - `fetcher(params, { signal })` must be a stable function (declared outside
//   the component).
// - When params change, the request for the old params is cancelled, so a slow
//   old answer can never overwrite a newer one.
// - The previous data stays on screen while the next page loads (no flicker).
export function useApiList(fetcher, params) {
  const [state, setState] = useState({ data: null, loading: true, error: '' });
  const [version, setVersion] = useState(0);
  const paramsKey = JSON.stringify(params);

  useEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ ...previous, loading: true, error: '' }));
    fetcher(JSON.parse(paramsKey), { signal: controller.signal })
      .then((data) => setState({ data, loading: false, error: '' }))
      .catch((error) => {
        if (axios.isCancel(error)) return; // replaced by a newer request
        setState((previous) => ({ ...previous, loading: false, error: getErrorMessage(error) }));
      });
    return () => controller.abort();
  }, [fetcher, paramsKey, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  return { ...state, reload };
}
