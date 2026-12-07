import { useEffect, useState } from 'react';
import { resendCode } from './authApi';
import { useCountdown } from './useCountdown';
import { toast } from '@/store/toastStore';
import { getErrorMessage } from '@/lib/api';
import { t } from '@/lib/i18n';

// "Didn't get it? Resend code" with a 60 second wait, matching the server.
export default function ResendCode({ challengeToken, onSent }) {
  const [left, start] = useCountdown(60);
  const [busy, setBusy] = useState(false);

  useEffect(() => start(60), [challengeToken, start]);

  const resend = async () => {
    setBusy(true);
    try {
      await resendCode(challengeToken);
      toast.success(t('If a code can be sent, it is on its way.'));
      start(60);
      onSent?.();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <p className="text-sm text-muted-foreground">
      Did not get it? Check your spam folder or{' '}
      {left > 0 ? (
        <span aria-live="off">resend in {left}s</span>
      ) : (
        <button type="button" onClick={resend} disabled={busy} className="font-medium text-primary underline underline-offset-4">
          {t('resend the code')}
        </button>
      )}
      .
    </p>
  );
}
