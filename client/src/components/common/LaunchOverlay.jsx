import { useEffect, useLayoutEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Boxes } from 'lucide-react';
import { gsap } from '@/lib/gsap';
import { useAuthStore } from '@/store/authStore';
import { useLaunchStore } from '@/store/launchStore';
import { useLockScroll } from '@/hooks/useLockScroll';
import { t } from '@/lib/i18n';

const RING = 2 * Math.PI * 44;
const preloadApp = () => Promise.race([import('@/pages/app/DashboardPage'), new Promise((resolve) => setTimeout(resolve, 4000))]);

// A dark curtain that opens out from the button, shows the logo with a progress ring
// and a few honest status lines while the app loads, then splits and lifts away.
// Visitors who prefer reduced motion skip all of it.
export default function LaunchOverlay() {
  const { running, mode, target, origin, finish } = useLaunchStore();
  const navigate = useNavigate();
  const root = useRef(null);
  useLockScroll(running);

  useLayoutEffect(() => {
    if (!running) return undefined;
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: reduce)', () => {
      if (mode === 'click') navigate(target);
      finish();
    });

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const first = (useAuthStore.getState().user?.name ?? '').split(' ')[0];
        const messages = [t('Opening your workspace'), t('Loading stock and orders'), first ? t('Welcome back, {{name}}', { name: first }) : t('Almost ready')];
        const status = root.current.querySelector('[data-launch="status"]');
        const setMessage = (index) => {
          status.textContent = messages[index];
        };
        setMessage(0);

        const tl = gsap.timeline({ onComplete: finish });
        const curtain = root.current.querySelector('[data-launch="curtain"]');
        const halves = root.current.querySelectorAll('[data-launch="half"]');

        if (mode === 'click') {
          const radius = Math.hypot(Math.max(origin.x, window.innerWidth - origin.x), Math.max(origin.y, window.innerHeight - origin.y)) + 40;
          tl.fromTo(curtain, { clipPath: `circle(0px at ${origin.x}px ${origin.y}px)` }, { clipPath: `circle(${radius}px at ${origin.x}px ${origin.y}px)`, duration: 0.75, ease: 'power3.inOut' });
        }
        tl.from('[data-launch="mark"]', { scale: 0.6, opacity: 0, duration: 0.55, ease: 'back.out(1.7)' }, mode === 'click' ? '-=0.2' : 0);
        tl.from('[data-launch="status"]', { y: 10, opacity: 0, duration: 0.4 }, '<0.15');
        tl.fromTo('[data-launch="ring"]', { strokeDashoffset: RING }, { strokeDashoffset: 0, duration: 1.5, ease: 'power1.inOut' }, '<');
        tl.call(() => setMessage(1), null, '<0.5');
        tl.call(() => setMessage(2), null, '<0.6');

        // Do not lift the curtain until the app code has arrived.
        tl.call(() => {
          tl.pause();
          preloadApp().finally(() => {
            if (mode === 'click') navigate(target);
            // one beat for the new page to mount underneath
            setTimeout(() => tl.resume(), 120);
          });
        });

        tl.to('[data-launch="center"]', { opacity: 0, y: -14, scale: 1.04, duration: 0.35, ease: 'power2.in' }, '>0.1');
        tl.to(halves[0], { yPercent: -101, duration: 0.85, ease: 'power4.inOut' }, '>');
        tl.to(halves[1], { yPercent: 101, duration: 0.85, ease: 'power4.inOut' }, '<');
      }, root);
      return () => ctx.revert();
    });

    return () => mm.revert();
    // The transition runs once per start; these values are read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  // Move keyboard focus onto the overlay so keys do not act on the page behind it.
  useEffect(() => {
    if (running) root.current?.focus();
  }, [running]);

  if (!running) return null;

  const glow = 'radial-gradient(60% 50% at 50% 45%, color-mix(in srgb, var(--primary) 38%, transparent), transparent 70%)';
  return (
    <div ref={root} tabIndex={-1} role="status" aria-live="polite" className="fixed inset-0 z-[100] outline-none">
      <div data-launch="curtain" className="absolute inset-0" style={mode === 'click' ? { clipPath: `circle(0px at ${origin.x}px ${origin.y}px)` } : undefined}>
        <div data-launch="half" className="absolute inset-x-0 top-0 h-1/2 overflow-hidden bg-[#0b1020]">
          <div className="absolute inset-x-0 top-0 h-[200%]" style={{ backgroundImage: glow }} />
        </div>
        <div data-launch="half" className="absolute inset-x-0 bottom-0 h-1/2 overflow-hidden bg-[#0b1020]">
          <div className="absolute inset-x-0 bottom-0 h-[200%]" style={{ backgroundImage: glow }} />
        </div>
        <div data-launch="center" className="absolute inset-0 flex flex-col items-center justify-center gap-7 text-white">
          <div data-launch="mark" className="relative flex h-28 w-28 items-center justify-center">
            <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
              <circle cx="50" cy="50" r="44" fill="none" stroke="rgb(255 255 255 / 0.14)" strokeWidth="3" />
              <circle data-launch="ring" cx="50" cy="50" r="44" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeDasharray={RING} strokeDashoffset={RING} />
            </svg>
            <span className="bg-brand-gradient flex h-16 w-16 items-center justify-center rounded-2xl text-primary-foreground shadow-[0_0_40px_rgb(124_92_252/0.55)]">
              <Boxes size={32} aria-hidden="true" />
            </span>
          </div>
          <p data-launch="status" className="font-heading text-lg font-semibold tracking-tight" />
        </div>
      </div>
    </div>
  );
}
