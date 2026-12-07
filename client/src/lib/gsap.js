import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// Register plugins once, in one place, then import gsap from here everywhere.
gsap.registerPlugin(ScrollTrigger);

export { gsap, ScrollTrigger };
