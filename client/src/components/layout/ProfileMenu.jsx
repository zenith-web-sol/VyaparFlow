import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, CircleUser, LogOut } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useDismiss } from '@/hooks/useDismiss';
import { cn, getInitials } from '@/lib/utils';
import { t } from '@/lib/i18n';

// Opens a small panel with who you are, a link to your account, and log out.
export default function ProfileMenu() {
  const user = useAuthStore((state) => state.user);
  const business = useAuthStore((state) => state.business);
  const logout = useAuthStore((state) => state.logout);

  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const wrapperRef = useRef(null);
  const buttonRef = useRef(null);

  const handleDismiss = useCallback(({ reason }) => {
    setOpen(false);
    if (reason === 'escape') buttonRef.current?.focus();
  }, []);
  useDismiss(wrapperRef, open, handleDismiss);

  const handleLogout = async () => {
    setLoggingOut(true);
    await logout(); // ProtectedRoute then sends the user to /login
  };

  return (
    <div ref={wrapperRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="profile-menu"
        aria-label={t('Account menu for {{name}}', { name: user?.name ?? t('you') })}
        className="inline-flex h-11 items-center gap-2 rounded-md border bg-card ps-1.5 pe-2 transition-colors hover:bg-muted"
      >
        <span className="bg-brand-gradient flex h-8 w-8 items-center justify-center rounded-md text-xs font-bold text-primary-foreground">
          {getInitials(user?.name)}
        </span>
        <ChevronDown size={16} className={cn('transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </button>

      {open && (
        <div
          id="profile-menu"
          className="animate-fade-up absolute end-0 top-full z-40 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-xl border bg-card shadow-card"
        >
          <div className="border-b px-4 py-3">
            <p className="truncate font-semibold">{user?.name}</p>
            <p className="truncate text-sm text-muted-foreground">{user?.email}</p>
            <p className="mt-1.5 flex items-center gap-2 text-xs text-muted-foreground">
              <span className="truncate">{business?.name}</span>
              <span className="rounded-full bg-muted px-2 py-0.5 font-semibold capitalize text-foreground">{user?.role}</span>
            </p>
          </div>
          <div className="p-2">
            <Link
              to="/app/account"
              onClick={() => setOpen(false)}
              className="flex h-11 items-center gap-3 rounded-md px-3 text-sm hover:bg-muted"
            >
              <CircleUser size={16} aria-hidden="true" />
              {t('Account')}
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="flex h-11 w-full items-center gap-3 rounded-md px-3 text-start text-sm hover:bg-muted disabled:opacity-60"
            >
              <LogOut size={16} aria-hidden="true" />
              {loggingOut ? t('Logging out...') : t('Log out')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
