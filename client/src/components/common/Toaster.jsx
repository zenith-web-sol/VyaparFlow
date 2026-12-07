import { AlertCircle, Bell, CheckCircle2, X } from 'lucide-react';
import { useToastStore } from '@/store/toastStore';
import { cn } from '@/lib/utils';
import { t } from '@/lib/i18n';

// Screen readers announce new messages because the wrapper is a live region.
// Each message has an icon AND words, so colour is never the only signal.
export default function Toaster() {
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-[70] flex flex-col items-end gap-2 sm:start-auto sm:w-96"
    >
      {toasts.map((item) => {
        const Icon = item.type === 'error' ? AlertCircle : item.type === 'info' ? Bell : CheckCircle2;
        return (
          <div
            key={item.id}
            className="animate-fade-up pointer-events-auto flex w-full items-start gap-3 rounded-xl border bg-card p-4 shadow-card"
          >
            <Icon
              size={18}
              className={cn('mt-0.5 shrink-0', item.type === 'error' ? 'text-danger' : item.type === 'info' ? 'text-primary' : 'text-success')}
              aria-hidden="true"
            />
            <p className="min-w-0 flex-1 text-sm">{item.message}</p>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label={t('Dismiss message')}
              className="-m-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
