import { Link } from 'react-router-dom';
import { ArrowLeft, Package, Users, TrendingUp } from 'lucide-react';
import BrandLogo from '@/components/common/BrandLogo';
import ThemeToggle from '@/components/common/ThemeToggle';
import { t } from '@/lib/i18n';

const POINTS = [
  { icon: Package, text: 'Track stock across products and categories' },
  { icon: Users, text: 'Manage orders, customers and suppliers' },
  { icon: TrendingUp, text: 'See revenue and profit at a glance' },
];

// Shared frame for the login and register pages: brand panel on the left
// (large screens only) and the form on the right.
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      {/* The panel is always dark, in both themes, so its text colours are fixed. */}
      <aside className="relative hidden overflow-hidden bg-[#0b1020] p-12 text-slate-300 lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden="true" className="pointer-events-none absolute -start-24 -top-32 h-96 w-96 rounded-full bg-primary/30 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 end-0 h-96 w-96 rounded-full bg-accent-to/20 blur-3xl" />

        <Link to="/" className="relative w-fit rounded-md" aria-label={t('VyaparFlow home')}>
          <BrandLogo className="text-white" />
        </Link>

        <div className="relative">
          <h2 className="max-w-md text-4xl font-extrabold leading-tight text-white">
            {t('Your whole wholesale business, in one flow.')}
          </h2>
          <ul className="mt-8 space-y-4">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-md bg-white/10 text-white">
                  <Icon size={18} aria-hidden="true" />
                </span>
                {t(text)}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-sm text-slate-400">{t('VyaparFlow: smart wholesale business management.')}</p>
      </aside>

      <div className="flex min-h-screen flex-col">
        <header className="flex items-center justify-between px-4 py-4 sm:px-8">
          <div className="flex items-center gap-4">
            <Link to="/" className="rounded-md lg:hidden" aria-label={t('VyaparFlow home')}>
              <BrandLogo />
            </Link>
            <Link
              to="/"
              className="inline-flex h-11 items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              {t('Back to home')}
            </Link>
          </div>
          <ThemeToggle />
        </header>

        <main className="flex flex-1 items-center justify-center px-4 pb-12 sm:px-8">
          <div className="animate-fade-up w-full max-w-md">
            <h1 className="text-3xl font-extrabold">{title}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
            <div className="mt-8">{children}</div>
            <p className="mt-6 text-center text-sm text-muted-foreground">{footer}</p>
          </div>
        </main>
      </div>
    </div>
  );
}
