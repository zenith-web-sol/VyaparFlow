import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw } from 'lucide-react';
import { gsap } from '@/lib/gsap';
import { scrollToSection } from '@/lib/smoothScroll';
import { useAuthStore } from '@/store/authStore';
import { buttonStyles } from '@/components/common/AppButton';
import LaunchLink from '@/components/common/LaunchLink';
import HeroLedger from './HeroLedger';

// The one orchestrated moment on the page: a day-book page gets written by hand,
// one sale after another, a "paid" stamp lands, the total is underlined, and a
// low-stock alert slips in. It plays once and can be replayed. On a mouse, the page
// tilts very slightly to follow the pointer. With reduced motion, the finished page
// is simply there.
export default function Hero() {
  const root = useRef(null);
  const timeline = useRef(null);
  const [canReplay, setCanReplay] = useState(false);
  const authenticated = useAuthStore((state) => state.status === 'authenticated');

  useLayoutEffect(() => {
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
        const write = (target, at, duration = 0.7) =>
          tl.fromTo(target, { clipPath: 'inset(-10% 100% -10% 0)' }, { clipPath: 'inset(-10% -2% -10% 0)', duration, ease: 'power1.inOut' }, at);

        tl.from('[data-hero="text"]', { y: 22, opacity: 0, duration: 0.8, stagger: 0.12 });
        tl.from('[data-ledger="card"]', { y: 36, rotate: 3, opacity: 0, duration: 0.9 }, 0.2);

        // The first two lines are written, then each sale: name and item, then the amount.
        const rows = gsap.utils.toArray('[data-ledger="row"]', root.current);
        const headers = gsap.utils.toArray('header [data-ledger="write"]', root.current);
        write(headers[0], 0.9, 0.6);
        write(headers[1], 1.2, 0.4);
        rows.forEach((row, index) => {
          const at = 1.7 + index * 1.15;
          const [who, amount] = row.querySelectorAll('[data-ledger="write"]');
          write(who, at, 0.8);
          write(amount, at + 0.6, 0.45);
        });

        // The stamp comes down hard on the last sale.
        const stampAt = 1.7 + 2 * 1.15 + 1.1;
        tl.fromTo('[data-ledger="stamp"]', { scale: 2.6, opacity: 0, rotate: -26 }, { scale: 1, opacity: 1, rotate: -12, duration: 0.22, ease: 'power4.in' }, stampAt);
        tl.to('[data-ledger="card"]', { x: 3, yoyo: true, repeat: 3, duration: 0.04, ease: 'none' }, stampAt + 0.2);
        tl.to('[data-ledger="card"]', { x: 0, duration: 0.05 }, '>');

        const footerWrites = gsap.utils.toArray('footer [data-ledger="write"]', root.current);
        write(footerWrites[0], stampAt + 0.5, 0.5);
        write(footerWrites[1], stampAt + 0.9, 0.5);
        const path = root.current.querySelector('[data-ledger="underline"]');
        const length = path.getTotalLength();
        tl.fromTo(path, { strokeDasharray: length, strokeDashoffset: length }, { strokeDashoffset: 0, duration: 0.7, ease: 'power2.out' }, stampAt + 1.4);
        tl.from('[data-ledger="alert"]', { y: 24, x: -12, opacity: 0, duration: 0.6, ease: 'back.out(1.5)' }, stampAt + 2);

        timeline.current = tl;

        // A very small tilt that follows the mouse (not on touch screens).
        const tilt = root.current.querySelector('[data-ledger="tilt"]');
        if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
          const rotateX = gsap.quickTo('[data-ledger="card"]', 'rotationX', { duration: 0.6, ease: 'power3.out' });
          const rotateY = gsap.quickTo('[data-ledger="card"]', 'rotationY', { duration: 0.6, ease: 'power3.out' });
          const onMove = (event) => {
            const box = tilt.getBoundingClientRect();
            rotateY(((event.clientX - box.left) / box.width - 0.5) * 7);
            rotateX(-((event.clientY - box.top) / box.height - 0.5) * 7);
          };
          const onLeave = () => {
            rotateX(0);
            rotateY(0);
          };
          tilt.addEventListener('pointermove', onMove);
          tilt.addEventListener('pointerleave', onLeave);
          return () => {
            tilt.removeEventListener('pointermove', onMove);
            tilt.removeEventListener('pointerleave', onLeave);
          };
        }
        return undefined;
      }, root);

      setCanReplay(true);
      return () => {
        ctx.revert();
        timeline.current = null;
        setCanReplay(false);
      };
    });

    return () => mm.revert();
  }, []);

  return (
    <section ref={root} className="relative overflow-hidden pb-24 pt-32 sm:pb-32 sm:pt-40">
      <div aria-hidden="true" className="bg-ruled pointer-events-none absolute inset-0" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 top-10 h-[28rem] w-[28rem] rounded-full bg-primary/15 blur-3xl" />

      <div className="relative mx-auto grid max-w-6xl items-center gap-20 px-4 sm:px-6 lg:grid-cols-[1.05fr_0.95fr]">
        <div>
          <h1 data-hero="text" className="max-w-xl text-4xl font-extrabold leading-[1.06] tracking-tight sm:text-5xl lg:text-[3.5rem]">
            Your hisaab-kitaab, finally in one place.
          </h1>
          <p data-hero="text" className="mt-6 max-w-lg text-lg leading-relaxed text-muted-foreground">
            Stock, sales, customers, suppliers and invoices for wholesalers. See what is on the shelf, what sold today
            and who still owes you, without turning a single page.
          </p>
          <div data-hero="text" className="mt-9 flex flex-wrap gap-3">
            {authenticated ? (
              <LaunchLink to="/app" className={buttonStyles({ size: 'lg' })}>
                Open app
              </LaunchLink>
            ) : (
              <Link to="/register" className={buttonStyles({ size: 'lg' })}>
                Create your workspace
              </Link>
            )}
            <a
              href="#how"
              onClick={(event) => {
                event.preventDefault();
                scrollToSection('how');
              }}
              className={buttonStyles({ variant: 'secondary', size: 'lg' })}
            >
              See how it works
            </a>
          </div>
          <p data-hero="text" className="mt-4 text-sm text-muted-foreground">
            Free to try. Works on phone, tablet and desktop.
          </p>
        </div>

        <div className="pb-8 lg:pl-6">
          <HeroLedger />
          {canReplay && (
            <button
              type="button"
              onClick={() => timeline.current?.restart()}
              className="mt-12 inline-flex h-11 items-center gap-2 rounded-md px-2 text-sm text-muted-foreground hover:text-foreground"
            >
              <RotateCcw size={16} aria-hidden="true" />
              Replay the page
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
