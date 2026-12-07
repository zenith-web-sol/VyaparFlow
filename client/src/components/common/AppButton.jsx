import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-opacity disabled:cursor-not-allowed disabled:opacity-60';

const SIZES = {
  sm: 'h-10 px-3 text-sm',
  md: 'h-11 px-4 text-sm',
  lg: 'h-12 px-6 text-base',
};

const VARIANTS = {
  primary: 'bg-brand-gradient text-primary-foreground hover:opacity-90',
  secondary: 'border border-field-border bg-card text-foreground hover:bg-muted',
  ghost: 'text-foreground hover:bg-muted',
  // Outlined red for actions that lock someone out or remove something.
  danger: 'border border-danger/60 bg-card text-danger hover:bg-danger/10',
  // Outlined green for undoing one of those.
  success: 'border border-success/60 bg-card text-success hover:bg-success/10',
};

// The same look for real <button>s (AppButton) and for links that should look
// like buttons: <Link className={buttonStyles({ size: 'lg' })}>
export const buttonStyles = ({ variant = 'primary', size = 'md', className } = {}) =>
  cn(BASE, SIZES[size], VARIANTS[variant], className);

// Named AppButton (not "button") so it never collides with shadcn's button.jsx
// on case-insensitive file systems like Windows.
export default function AppButton({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  className,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonStyles({ variant, size, className })}
      {...props}
    >
      {loading && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
