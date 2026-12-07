import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Mail, ShieldCheck } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import AppButton from '@/components/common/AppButton';
import CodeField from './CodeField';
import ResendCode from './ResendCode';
import FormBanner from './FormBanner';
import { GoogleMark } from './GoogleButton';
import { codeSchema } from './schemas';
import { requestSecurityCode, setTwoFactor, googleLink } from './authApi';
import { getGoogleIdToken, googleEnabled } from '@/lib/firebase';
import { getErrorMessage } from '@/lib/api';
import { toast } from '@/store/toastStore';
import { t } from '@/lib/i18n';

// Account page card: two-step verification by email code, and the Google link.
export default function SignInSecurity() {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const [challenge, setChallenge] = useState(null); // { challengeToken, enabled }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const start = async (enabled) => {
    setBusy(true);
    setError('');
    try {
      const { challengeToken } = await requestSecurityCode();
      setChallenge({ challengeToken, enabled });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const linkGoogle = async () => {
    setBusy(true);
    setError('');
    try {
      const profile = await getGoogleIdToken();
      if (!profile) return;
      const data = await googleLink(profile.idToken);
      setUser(data.user);
      toast.success(t('Google is connected. You can now use "Continue with Google".'));
    } catch (err) {
      setError(err.response ? getErrorMessage(err) : err.message);
    } finally {
      setBusy(false);
    }
  };

  const twoFactorOn = Boolean(user?.twoFactorEnabled);

  return (
    <section className="rounded-xl border bg-card p-6 shadow-card">
      <h2 className="font-heading text-lg font-bold">{t('Sign-in security')}</h2>
      <div className="mt-4 space-y-6">
        <FormBanner>{error}</FormBanner>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 gap-3">
            <Mail size={20} className="mt-0.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold">
                {t('Two-step verification')}{' '}
                <span className={`ms-1 rounded-full px-2 py-0.5 text-xs font-semibold ${twoFactorOn ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground'}`}>
                  {twoFactorOn ? t('On') : t('Off')}
                </span>
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {twoFactorOn
                  ? t('After your password, we email a 6-digit code to {{email}}.', { email: user.email })
                  : t('Ask for a 6-digit code sent to {{email}} each time you log in with your password.', { email: user?.email })}
              </p>
            </div>
          </div>
          {!challenge && (
            <AppButton variant={twoFactorOn ? 'danger' : 'secondary'} size="sm" loading={busy} onClick={() => start(!twoFactorOn)}>
              {twoFactorOn ? t('Turn off') : t('Turn on')}
            </AppButton>
          )}
        </div>

        {challenge && (
          <ConfirmCode
            challenge={challenge}
            onCancel={() => setChallenge(null)}
            onDone={(updated) => {
              setUser(updated);
              setChallenge(null);
              toast.success(challenge.enabled ? t('Two-step verification is on.') : t('Two-step verification is off.'));
            }}
          />
        )}

        {googleEnabled && (
          <div className="flex flex-wrap items-start justify-between gap-4 border-t pt-6">
            <div className="flex min-w-0 flex-1 gap-3">
              <GoogleMark />
              <div>
                <h3 className="text-sm font-semibold">
                  Google{' '}
                  <span className={`ms-1 rounded-full px-2 py-0.5 text-xs font-semibold ${user?.googleLinked ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground'}`}>
                    {user?.googleLinked ? t('Connected') : t('Not connected')}
                  </span>
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {user?.googleLinked
                    ? 'You can log in with "Continue with Google".'
                    : t('Connect the Google account for {{email}} to log in with one click.', { email: user?.email })}
                </p>
              </div>
            </div>
            {!user?.googleLinked && (
              <AppButton variant="secondary" size="sm" loading={busy} onClick={linkGoogle}>
                {t('Connect Google')}
              </AppButton>
            )}
          </div>
        )}

        {twoFactorOn && (
          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldCheck size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            {t('Logging in with Google does not ask for an email code, because Google has already verified you.')}
          </p>
        )}
      </div>
    </section>
  );
}

function ConfirmCode({ challenge, onCancel, onDone }) {
  const [error, setError] = useState('');
  const {
    register,
    handleSubmit,
    setError: setFieldError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(codeSchema), defaultValues: { code: '' } });

  const onSubmit = async ({ code }) => {
    setError('');
    try {
      const data = await setTwoFactor({ challengeToken: challenge.challengeToken, code, enabled: challenge.enabled });
      onDone(data.user);
    } catch (err) {
      if (err.response?.status === 400 || err.response?.status === 401) {
        setFieldError('code', { type: 'server', message: getErrorMessage(err) });
      } else {
        setError(getErrorMessage(err));
      }
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 rounded-lg border bg-muted/40 p-4">
      <p className="text-sm">{challenge.enabled ? t('We emailed you a code. Enter it to turn on two-step verification.') : t('We emailed you a code. Enter it to turn off two-step verification.')}</p>
      <FormBanner>{error}</FormBanner>
      <CodeField error={errors.code?.message} autoFocus {...register('code')} />
      <div className="flex flex-wrap gap-3">
        <AppButton type="submit" size="sm" loading={isSubmitting}>
          {t('Confirm')}
        </AppButton>
        <AppButton variant="ghost" size="sm" onClick={onCancel}>
          {t('Cancel')}
        </AppButton>
      </div>
      <ResendCode challengeToken={challenge.challengeToken} />
    </form>
  );
}
