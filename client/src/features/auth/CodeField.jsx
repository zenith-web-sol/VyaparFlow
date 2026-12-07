import { forwardRef } from 'react';
import TextField from '@/components/common/TextField';

// The 6-digit code box. Digits only, big spaced numbers, and the browser /
// phone can offer the code from the email or SMS (autoComplete one-time-code).
const CodeField = forwardRef(function CodeField({ label = '6-digit code', ...props }, ref) {
  return (
    <TextField
      ref={ref}
      label={label}
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={6}
      placeholder="123456"
      className="[&_input]:text-center [&_input]:text-lg [&_input]:font-semibold [&_input]:tracking-[0.5em] [&_input]:tabular-nums"
      {...props}
    />
  );
});

export default CodeField;
