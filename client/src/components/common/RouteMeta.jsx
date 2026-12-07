import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { ALL_ITEMS } from '@/lib/navigation';
import { useLocaleStore } from '@/store/localeStore';
import { t } from '@/lib/i18n';

const SITE = 'VyaparFlow';
const HOME_TITLE = 'VyaparFlow: Smart Wholesale Business Management';

const PUBLIC_TITLES = {
  '/register': 'Create your workspace',
  '/login': 'Log in',
  '/forgot-password': 'Reset your password',
  '/status': 'System status',
};

// Keeps the browser tab title right on every page (also what screen readers
// announce after a navigation) and tells search engines which pages to leave out
// of results. Only the landing page is meant to be found on Google; the app
// and the account pages are private. robots.txt blocks /app as well.
export default function RouteMeta() {
  const { pathname } = useLocation();
  const localeVersion = useLocaleStore((state) => state.version); // re-title when the language changes

  useEffect(() => {
    let title = HOME_TITLE;
    if (pathname !== '/') {
      const item = [...ALL_ITEMS].sort((a, b) => b.path.length - a.path.length).find((entry) => pathname === entry.path || pathname.startsWith(`${entry.path}/`));
      const name = t(PUBLIC_TITLES[pathname] || item?.label || 'Page not found');
      title = `${name} | ${SITE}`;
    }
    document.title = title;

    const indexable = pathname === '/' || pathname === '/register';
    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement('meta');
      robots.name = 'robots';
      document.head.appendChild(robots);
    }
    robots.content = indexable ? 'index, follow, max-image-preview:large' : 'noindex, nofollow';
  }, [pathname, localeVersion]);

  return null;
}
