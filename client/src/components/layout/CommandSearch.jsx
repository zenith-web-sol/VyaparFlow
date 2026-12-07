import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { getSearchItems } from '@/lib/navigation';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { useLockScroll } from '@/hooks/useLockScroll';
import { cn } from '@/lib/utils';
import EmptyState from '@/components/common/EmptyState';
import { t } from '@/lib/i18n';

const isMac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform);

// Search for pages. Open it with the button, Ctrl+K (Cmd+K on Mac) or "/".
// Use the arrow keys and Enter, or click. Searching products, customers and
// orders is added together with those modules.
export default function CommandSearch() {
  const role = useAuthStore((state) => state.user?.role);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const dialogRef = useRef(null);
  const listId = useId();

  const items = useMemo(() => getSearchItems(role), [role]);
  const results = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return items;
    return items.filter((item) => `${t(item.label)} ${item.label} ${item.keywords ?? ''}`.toLowerCase().includes(text));
  }, [items, query]);

  useFocusTrap(dialogRef, open);
  useLockScroll(open);

  // Global shortcuts.
  useEffect(() => {
    const onKeyDown = (event) => {
      const target = event.target;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(true);
      } else if (event.key === '/' && !typing && !open) {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  // Keep the highlighted result visible when arrowing through a long list.
  useEffect(() => {
    if (open) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active, listId]);

  const close = () => {
    setOpen(false);
    setQuery('');
    setActive(0);
  };

  const choose = (item) => {
    close();
    navigate(item.path);
  };

  const onInputKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => (results.length ? (index + 1) % results.length : 0));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => (results.length ? (index - 1 + results.length) % results.length : 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (results[active]) choose(results[active]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-md border border-field-border bg-card px-3 text-sm text-muted-foreground transition-colors hover:bg-muted sm:w-72 sm:flex-none"
      >
        <Search size={16} className="shrink-0" aria-hidden="true" />
        <span className="truncate">{t('Search pages')}</span>
        <kbd className="ms-auto hidden rounded border px-1.5 py-0.5 text-xs sm:inline">{isMac ? '⌘ K' : 'Ctrl K'}</kbd>
      </button>

      {open &&
        createPortal(
          // Portal to <body>: the sticky top bar uses backdrop-filter, which would
          // otherwise trap a fixed-position dialog inside the top bar.
          <div
            className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-[12vh]"
            onMouseDown={(event) => event.target === event.currentTarget && close()}
          >
            <div
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              aria-label={t('Search pages')}
              className="w-full max-w-lg overflow-hidden rounded-xl border bg-card shadow-card"
            >
              <div className="flex items-center gap-3 border-b px-4">
                <Search size={18} className="shrink-0 text-muted-foreground" aria-hidden="true" />
                <input
                  type="text"
                  role="combobox"
                  aria-expanded="true"
                  aria-controls={listId}
                  aria-activedescendant={results[active] ? `${listId}-${active}` : undefined}
                  aria-label={t('Search pages')}
                  autoComplete="off"
                  placeholder={t('Search pages')}
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setActive(0);
                  }}
                  onKeyDown={onInputKeyDown}
                  className="h-14 min-w-0 flex-1 bg-transparent text-base focus-visible:outline-offset-[-2px]"
                />
              </div>

              {results.length > 0 ? (
                <ul id={listId} role="listbox" aria-label={t('Pages')} className="max-h-80 overflow-y-auto p-2">
                  {results.map((item, index) => {
                    const Icon = item.icon;
                    return (
                      <li
                        key={item.path}
                        id={`${listId}-${index}`}
                        role="option"
                        aria-selected={index === active}
                        onMouseMove={() => setActive(index)}
                        onClick={() => choose(item)}
                        className={cn(
                          'flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 text-sm',
                          index === active ? 'bg-primary/10 text-primary' : 'text-foreground'
                        )}
                      >
                        <Icon size={18} className="shrink-0" aria-hidden="true" />
                        {t(item.label)}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="p-4">
                  <EmptyState
                    as="p"
                    icon={Search}
                    title={t('No pages match "{{query}}"', { query: query.trim() })}
                    description={t('Try a different word, such as stock, customer or invoice.')}
                    className="border-0 py-6"
                  />
                </div>
              )}

              <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">
                {t('Up and down arrows to move, Enter to open, Esc to close.')}
              </p>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
