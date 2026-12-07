import { Link } from 'react-router-dom';
import { buttonStyles } from '@/components/common/AppButton';

// A fixed dark panel in both themes, like the brand panel on the login page.
export default function CtaBand() {
  return (
    <section className="px-4 pb-20 sm:px-6 sm:pb-28">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-2xl bg-[#0b1020] px-6 py-14 sm:px-12 sm:py-16">
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-primary/30 blur-3xl" />
        <div className="relative max-w-xl">
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Put your stock, orders and invoices in one place.
          </h2>
          <p className="mt-4 text-slate-300">Create a workspace for your business, then add your first product.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register" className={buttonStyles({ size: 'lg' })}>
              Create your workspace
            </Link>
            <Link to="/login" className={buttonStyles({ variant: 'secondary', size: 'lg' })}>
              Log in
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
