import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useUiStore } from '@/store/uiStore';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { useLockScroll } from '@/hooks/useLockScroll';
import SidebarContent from './SidebarContent';
import { t } from '@/lib/i18n';

// The sidebar as a slide-in drawer on phones and tablets. A real modal dialog:
// focus stays inside, Escape closes it, the page behind does not scroll.
export default function MobileNav() {
  const open = useUiStore((state) => state.mobileNavOpen);
  const setOpen = useUiStore((state) => state.setMobileNav);
  const { pathname } = useLocation();
  const panelRef = useRef(null);

  useFocusTrap(panelRef, open);
  useLockScroll(open);

  // Close after navigating to another page.
  useEffect(() => {
    setOpen(false);
  }, [pathname, setOpen]);

  // Close on Escape, and if the window grows to desktop size.
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => event.key === 'Escape' && setOpen(false);
    const desktop = window.matchMedia('(min-width: 1024px)');
    const onChange = (event) => event.matches && setOpen(false);
    window.addEventListener('keydown', onKeyDown);
    desktop.addEventListener('change', onChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      desktop.removeEventListener('change', onChange);
    };
  }, [open, setOpen]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('Main menu')}
        className="animate-slide-in relative h-full w-72 max-w-[85vw] border-e bg-card shadow-card"
      >
        <SidebarContent onNavigate={() => setOpen(false)} onClose={() => setOpen(false)} />
      </div>
    </div>
  );
}
