import { useId } from 'react';

// The VF insignia: a shield with the letters V and F. Same artwork as
// public/favicon.svg. The colours are fixed brand colours (they do not change
// with the theme), so the mark looks the same everywhere.
export function LogoMark({ size = 36, className = '' }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false" className={`shrink-0 ${className}`}>
      <defs>
        <linearGradient id={id} x1="12" y1="2" x2="52" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#60a5fa" />
          <stop offset="0.5" stopColor="#3b82f6" />
          <stop offset="1" stopColor="#1d4ed8" />
        </linearGradient>
      </defs>
      <path d="M32 2.5 56.5 10.5v21c0 15-10.3 25.2-24.5 30.5C17.8 56.7 7.5 46.5 7.5 31.5v-21Z" fill={`url(#${id})`} />
      <path
        d="M32 6.5 52.5 13.2v18.3c0 12.7-8.6 21.4-20.5 26.5C20.1 52.9 11.5 44.2 11.5 31.5V13.2Z"
        fill="none"
        stroke="#fff"
        strokeOpacity=".35"
        strokeWidth="1.2"
      />
      <g transform="translate(0 1.5)" fill="none" stroke="#fff" strokeWidth="5.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17.5 17.5 26 44.5 34.5 17.5" />
        <path d="M41 44.5V17.5H50.5M41 30.5H48.5" />
      </g>
    </svg>
  );
}

// compact: the insignia only (used by the collapsed sidebar). The name stays
// available to screen readers.
export default function BrandLogo({ className = '', compact = false }) {
  return (
    <span className={`inline-flex items-center gap-2.5 font-heading text-xl font-bold tracking-tight ${className}`}>
      <LogoMark size={compact ? 32 : 34} />
      <span className={compact ? 'sr-only' : undefined}>VyaparFlow</span>
    </span>
  );
}
