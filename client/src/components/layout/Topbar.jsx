import { Menu } from 'lucide-react';
import { useUiStore } from '@/store/uiStore';
import ThemeToggle from '@/components/common/ThemeToggle';
import LanguageSwitcher from '@/components/common/LanguageSwitcher';
import { t } from '@/lib/i18n';
import CommandSearch from './CommandSearch';
import NotificationPanel from './NotificationPanel';
import ProfileMenu from './ProfileMenu';

export default function Topbar() {
  const mobileNavOpen = useUiStore((state) => state.mobileNavOpen);
  const setMobileNav = useUiStore((state) => state.setMobileNav);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur-md sm:px-6">
      <button
        type="button"
        onClick={() => setMobileNav(true)}
        aria-label={t('Open menu')}
        aria-expanded={mobileNavOpen}
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border bg-card lg:hidden"
      >
        <Menu size={18} aria-hidden="true" />
      </button>

      <CommandSearch />

      <div className="ms-auto flex shrink-0 items-center gap-2">
        <LanguageSwitcher />
        <ThemeToggle />
        <NotificationPanel />
        <ProfileMenu />
      </div>
    </header>
  );
}
