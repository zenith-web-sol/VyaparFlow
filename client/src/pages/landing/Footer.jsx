import { Link } from 'react-router-dom';
import BrandLogo from '@/components/common/BrandLogo';
import { scrollToSection } from '@/lib/smoothScroll';

const PRODUCT_LINKS = [
  { id: 'how', label: 'How it works' },
  { id: 'preview', label: 'Dashboard' },
  { id: 'trust', label: 'Security' },
  { id: 'pricing', label: 'Pricing' },
  { id: 'faq', label: 'FAQ' },
];

const linkClass = 'inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground';

export default function Footer() {
  return (
    <footer className="border-t">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:grid-cols-[1.4fr_1fr_1fr] sm:px-6">
        <div>
          <BrandLogo />
          <p className="mt-4 max-w-xs text-sm text-muted-foreground">
            Inventory, orders, customers, suppliers and invoices for wholesalers and distributors.
          </p>
        </div>

        <nav aria-label="Product">
          <h2 className="font-bold">Product</h2>
          <ul className="mt-3">
            {PRODUCT_LINKS.map((link) => (
              <li key={link.id}>
                <a
                  href={`#${link.id}`}
                  onClick={(event) => {
                    event.preventDefault();
                    scrollToSection(link.id);
                  }}
                  className={linkClass}
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Account">
          <h2 className="font-bold">Account</h2>
          <ul className="mt-3">
            <li>
              <Link to="/login" className={linkClass}>
                Log in
              </Link>
            </li>
            <li>
              <Link to="/register" className={linkClass}>
                Create your workspace
              </Link>
            </li>
            <li>
              <Link to="/status" className={linkClass}>
                System status
              </Link>
            </li>
          </ul>
        </nav>
      </div>

      <div className="border-t">
        <p className="mx-auto max-w-6xl px-4 py-6 text-sm text-muted-foreground sm:px-6">
          © {new Date().getFullYear()} VyaparFlow. A student software engineering project. The prices shown are
          sample content until payments are switched on.
        </p>
      </div>
    </footer>
  );
}
