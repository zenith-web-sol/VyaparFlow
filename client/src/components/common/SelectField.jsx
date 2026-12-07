import { forwardRef, useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { t } from '@/lib/i18n';

// A labelled dropdown that works with react-hook-form's register(), like TextField:
//   <SelectField label="Category" {...register('category')}><option value="">None</option>...</SelectField>
// It is a real <select>, so keyboard and screen reader behaviour comes for free.
const SelectField = forwardRef(function SelectField({ label, error, hint, className, children, ...props }, ref) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && !error && hintId, error && errorId].filter(Boolean).join(' ');

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <select
          ref={ref}
          id={id}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={describedBy || undefined}
          className={cn(
            'h-11 w-full appearance-none rounded-md border bg-card ps-3 pe-10 text-sm transition-colors focus-visible:border-ring',
            error ? 'border-danger' : 'border-field-border'
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          size={16}
          className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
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

export default SelectField;
