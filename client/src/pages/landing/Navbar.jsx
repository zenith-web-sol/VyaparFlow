import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X } from 'lucide-react';
import BrandLogo from '@/components/common/BrandLogo';
import ThemeToggle from '@/components/common/ThemeToggle';
import { buttonStyles } from '@/components/common/AppButton';
import LaunchLink from '@/components/common/LaunchLink';
import { useAuthStore } from '@/store/authStore';
import { scrollToSection } from '@/lib/smoothScroll';

const LINKS = [
  { id: 'how', label: 'How it works' },
  { id: 'preview', label: 'Dashboard' },
  { id: 'trust', label: 'Security' },
  { id: 'pricing', label: 'Pricing' },
  { id: 'faq', label: 'FAQ' },
];

export default function Navbar() {
  const authenticated = useAuthStore((state) => state.status === 'authenticated');
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Escape closes the mobile menu.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const goTo = (event, id) => {
    event.preventDefault();
    setOpen(false);
    scrollToSection(id);
  };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors ${
        scrolled || open ? 'border-b bg-background/85 backdrop-blur-md' : 'border-b border-transparent'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" aria-label="VyaparFlow home" className="rounded-md">
          <BrandLogo />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {LINKS.map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              onClick={(event) => goTo(event, link.id)}
              className="inline-flex h-11 items-center rounded-md px-3 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-2 md:flex">
            {authenticated ? (
              <LaunchLink to="/app" className={buttonStyles()}>
                Open app
              </LaunchLink>
            ) : (
              <>
                <Link to="/login" className={buttonStyles({ variant: 'ghost' })}>
                  Log in
                </Link>
                <Link to="/register" className={buttonStyles()}>
                  Create your workspace
                </Link>
              </>
            )}
          </div>
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-md border bg-card md:hidden"
          >
            {open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="border-t px-4 pb-5 pt-3 md:hidden"
          >
            <nav aria-label="Mobile">
              <ul>
                {LINKS.map((link) => (
                  <li key={link.id}>
                    <a
                      href={`#${link.id}`}
                      onClick={(event) => goTo(event, link.id)}
                      className="flex min-h-12 items-center text-base font-medium"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="mt-3 flex flex-col gap-2">
              {authenticated ? (
                <LaunchLink to="/app" className={buttonStyles({ className: 'w-full' })}>
                  Open app
                </LaunchLink>
              ) : (
                <>
                  <Link to="/register" className={buttonStyles({ className: 'w-full' })}>
                    Create your workspace
                  </Link>
                  <Link to="/login" className={buttonStyles({ variant: 'secondary', className: 'w-full' })}>
                    Log in
                  </Link>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
