import { forwardRef, useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import { t } from '@/lib/i18n';

// A labelled input that works with react-hook-form's register():
//   <TextField label="Email" error={errors.email?.message} {...register('email')} />
// Accessibility: real <label>, error announced with role="alert", aria-invalid,
// aria-describedby, 44px tall, password show/hide button reachable by keyboard.
const TextField = forwardRef(function TextField(
  { label, error, hint, type = 'text', className, ...props },
  ref
) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const [showPassword, setShowPassword] = useState(false);

  const isPassword = type === 'password';
  const describedBy = [hint && !error && hintId, error && errorId].filter(Boolean).join(' ');

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>

      <div className="relative">
        <input
          ref={ref}
          id={id}
          type={isPassword && showPassword ? 'text' : type}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={describedBy || undefined}
          className={cn(
            'h-11 w-full rounded-md border bg-card px-3 text-sm transition-colors',
            'placeholder:text-muted-foreground focus-visible:border-ring',
            isPassword && 'pe-12',
            error ? 'border-danger' : 'border-field-border'
          )}
          {...props}
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            aria-label={showPassword ? t('Hide password') : t('Show password')}
            aria-pressed={showPassword}
            className="absolute inset-y-0 end-0 flex w-11 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
          >
            {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        )}
      </div>

      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="mt-1.5 text-xs text-danger">
          {t(error)}
        </p>
      )}
    </div>
  );
});

export default TextField;
