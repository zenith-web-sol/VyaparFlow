import { useEffect } from 'react';
import Lenis from 'lenis';
import { gsap, ScrollTrigger } from '@/lib/gsap';

// The active Lenis instance (only exists on the landing page, and never when the
// visitor prefers reduced motion).
let lenis = null;

// Call once in the landing page. Gives inertial smooth scrolling and keeps
// GSAP's ScrollTrigger in sync with it.
export function useSmoothScroll() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const instance = new Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    });
    lenis = instance;

    instance.on('scroll', ScrollTrigger.update);
    const tick = (time) => instance.raf(time * 1000); // gsap time is in seconds
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      instance.destroy();
      lenis = null;
    };
  }, []);
}

// Scroll to a section by id. Smooth when Lenis is running, instant otherwise.
export function scrollToSection(id) {
  const element = document.getElementById(id);
  if (!element) return;
  if (lenis) lenis.scrollTo(element, { offset: -72 });
  else element.scrollIntoView({ block: 'start' });
  window.history.replaceState(null, '', `#${id}`);
}
