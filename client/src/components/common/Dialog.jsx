import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { useLockScroll } from '@/hooks/useLockScroll';
import { cn } from '@/lib/utils';
import { t } from '@/lib/i18n';

const SIZES = { sm: 'sm:max-w-md', md: 'sm:max-w-2xl', lg: 'sm:max-w-4xl' };

// A modal window. Render it only while it should be open:
//   {open && <Dialog title="..." onClose={() => setOpen(false)}>...</Dialog>}
// Focus stays inside, Escape and a click on the backdrop close it, the page
// behind does not scroll, and focus returns to the button that opened it.
// Put data-autofocus on the field that should get focus first.
// Set dismissible={false} while saving so it cannot be closed half way.
export default function Dialog({ title, description, onClose, children, size = 'md', dismissible = true }) {
  const panelRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useFocusTrap(panelRef, true);
  useLockScroll(true);

  useEffect(() => {
    panelRef.current?.querySelector('[data-autofocus]')?.focus();
  }, []);

  useEffect(() => {
    if (!dismissible) return undefined;
    const onKeyDown = (event) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, dismissible]);

  // Portal to <body> so the dialog is never trapped inside a parent with
  // backdrop-filter or overflow (same reason as the search dialog).
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onMouseDown={(event) => event.target === event.currentTarget && dismissible && onClose()}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className={cn(
          'flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-xl border bg-card shadow-card sm:rounded-xl',
          SIZES[size]
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="font-heading text-lg font-bold">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="mt-1 text-sm text-muted-foreground">
                {description}
              </p>
            )}
          </div>
          {dismissible && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t('Close')}
              className="-me-2 -mt-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md hover:bg-muted"
            >
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="overflow-y-auto px-5 py-5">{children}</div>
      </div>
    </div>,
    document.body
  );
}
