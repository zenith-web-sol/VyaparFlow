import { useCallback, useEffect, useState } from 'react';

// Counts down from `seconds` once start() is called. Used for "Resend code in 42s".
export function useCountdown(initial = 0) {
  const [left, setLeft] = useState(initial);

  useEffect(() => {
    if (left <= 0) return undefined;
    const timer = setTimeout(() => setLeft((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  const start = useCallback((seconds) => setLeft(seconds), []);
  return [left, start];
}
