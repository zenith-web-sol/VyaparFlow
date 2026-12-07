import { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { findItemByPath } from '@/lib/navigation';
import { PageSkeleton } from '@/components/common/Skeletons';
import Sidebar from './Sidebar';
import MobileNav from './MobileNav';
import Topbar from './Topbar';
import Toaster from '@/components/common/Toaster';
import { useLiveUpdates } from './useLiveUpdates';
import { t } from '@/lib/i18n';

// The frame around every logged-in page: sidebar, top bar, and the page itself.
export default function AppShell() {
  const { pathname } = useLocation();
  useLiveUpdates();

  // Keep the browser tab title in step with the page.
  useEffect(() => {
    const item = findItemByPath(pathname);
    document.title = `${item ? t(item.label) : t('App')} | VyaparFlow`;
  }, [pathname]);

  return (
    <div className="flex min-h-screen">
      <a
        href="#app-main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-card focus:px-4 focus:py-2 focus:shadow-card"
      >
        {t('Skip to content')}
      </a>

      <Sidebar />
      <MobileNav />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main id="app-main" tabIndex={-1} className="flex-1 px-4 py-8 sm:px-6 lg:px-8">
          {/* Pages load on demand; this shows while the next one's code downloads. */}
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <Toaster />
    </div>
  );
}
