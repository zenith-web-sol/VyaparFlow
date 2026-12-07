import { useEffect } from 'react';

// Closes a popover when the user clicks outside it, presses Escape, or tabs
// out of it. `ref` must wrap BOTH the trigger button and the panel, so that
// clicking the trigger is not counted as "outside".
// onClose receives { reason: 'outside' | 'escape' | 'blur' }.
export function useDismiss(ref, open, onClose) {
  useEffect(() => {
    if (!open) return undefined;
    const node = ref.current;

    const onPointerDown = (event) => {
      if (node && !node.contains(event.target)) onClose({ reason: 'outside' });
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose({ reason: 'escape' });
    };
    const onFocusOut = (event) => {
      if (event.relatedTarget && node && !node.contains(event.relatedTarget)) onClose({ reason: 'blur' });
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    node?.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      node?.removeEventListener('focusout', onFocusOut);
    };
  }, [ref, open, onClose]);
}
