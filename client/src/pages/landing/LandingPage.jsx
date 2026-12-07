import { MotionConfig } from 'motion/react';
import { useSmoothScroll } from '@/lib/smoothScroll';
import Navbar from './Navbar';
import Hero from './Hero';
import HowItWorks from './HowItWorks';
import DashboardPreview from './DashboardPreview';
import Trust from './Trust';
import Pricing from './Pricing';
import Faq from './Faq';
import CtaBand from './CtaBand';
import Footer from './Footer';

export default function LandingPage() {
  useSmoothScroll();

  return (
    // reducedMotion="user": Motion switches its movement animations off for
    // visitors who ask their device for less motion.
    <MotionConfig reducedMotion="user">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-card focus:px-4 focus:py-2 focus:shadow-card"
      >
        Skip to content
      </a>
      <Navbar />
      <main id="main">
        <Hero />
        <HowItWorks />
        <DashboardPreview />
        <Trust />
        <Pricing />
        <Faq />
        <CtaBand />
      </main>
      <Footer />
    </MotionConfig>
  );
}
