import { useEffect } from 'react';

// Stops the page behind a dialog or drawer from scrolling while it is open.
export function useLockScroll(active) {
  useEffect(() => {
    if (!active) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [active]);
}
