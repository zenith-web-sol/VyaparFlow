import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BellOff, CheckCheck, PackageMinus, ShoppingCart } from 'lucide-react';
import { useDismiss } from '@/hooks/useDismiss';
import { useNotificationStore } from '@/store/notificationStore';
import { formatDateTime } from '@/lib/utils';
import EmptyState from '@/components/common/EmptyState';
import AppButton from '@/components/common/AppButton';
import { t } from '@/lib/i18n';

const ICONS = { low_stock: PackageMinus, order_created: ShoppingCart };

// The bell. The list comes from the server and new items arrive live. Each item has
// an icon, words and an "Unread" label, so colour is never the only signal.
export default function NotificationPanel() {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);
  const buttonRef = useRef(null);
  const { items, unread, failed, loaded, markRead, markAllRead, load } = useNotificationStore();

  const handleDismiss = useCallback(({ reason }) => {
    setOpen(false);
    if (reason === 'escape') buttonRef.current?.focus();
  }, []);
  useDismiss(wrapperRef, open, handleDismiss);

  return (
    <div ref={wrapperRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="notification-panel"
        aria-label={unread > 0 ? t('Notifications, {{count}} unread', { count: unread }) : t('Notifications')}
        className="relative inline-flex h-11 w-11 items-center justify-center rounded-md border bg-card transition-colors hover:bg-muted"
      >
        <Bell size={18} aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute -end-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[11px] font-bold leading-5 text-white ring-2 ring-card" aria-hidden="true">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          id="notification-panel"
          role="region"
          aria-label={t('Notifications')}
          className="animate-fade-up absolute end-0 top-full z-40 mt-2 w-96 max-w-[calc(100vw-2rem)] rounded-xl border bg-card shadow-card"
        >
          <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
            <h2 className="text-sm font-bold">{t('Notifications')}</h2>
            {unread > 0 && (
              <AppButton size="sm" variant="ghost" onClick={markAllRead}>
                <CheckCheck size={14} aria-hidden="true" /> Mark all as read
              </AppButton>
            )}
          </div>

          {failed && (
            <div className="p-4 text-sm">
              <p className="text-danger">{t('Could not load notifications.')}</p>
              <AppButton size="sm" variant="secondary" className="mt-2" onClick={load}>{t('Try again')}</AppButton>
            </div>
          )}

          {!failed && loaded && items.length === 0 && (
            <div className="p-3">
              <EmptyState as="p" icon={BellOff} title={t('You\'re all caught up')} description={t('Low-stock warnings and new orders will show up here.')} className="border-0 py-8" />
            </div>
          )}

          {!failed && items.length > 0 && (
            <ul className="max-h-96 divide-y overflow-y-auto">
              {items.map((item) => {
                const Icon = ICONS[item.type] ?? Bell;
                const content = (
                  <>
                    <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className={item.read ? 'block text-sm' : 'block text-sm font-bold'}>
                        {!item.read && <span className="sr-only">{t('Unread:')} </span>}
                        {item.title}
                      </span>
                      {item.body && <span className="mt-0.5 block text-xs text-muted-foreground">{item.body}</span>}
                      <span className="mt-1 block text-xs text-muted-foreground">{formatDateTime(item.createdAt)}</span>
                    </span>
                    {!item.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />}
                  </>
                );
                const className = 'flex w-full items-start gap-3 px-4 py-3 text-start hover:bg-muted';
                return (
                  <li key={item.id}>
                    {item.link ? (
                      <Link
                        to={item.link}
                        className={className}
                        onClick={() => {
                          markRead([item.id]);
                          setOpen(false);
                        }}
                      >
                        {content}
                      </Link>
                    ) : (
                      <button type="button" className={className} onClick={() => markRead([item.id])}>
                        {content}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
