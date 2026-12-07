import { useState } from 'react';
import { ShieldCheck, ShieldAlert } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { getMe } from '@/features/auth/authApi';
import { getErrorMessage } from '@/lib/api';
import PageHeader from '@/components/common/PageHeader';
import AppButton from '@/components/common/AppButton';
import SignInSecurity from '@/features/auth/SignInSecurity';
import Preferences from '@/features/preferences/Preferences';
import { t } from '@/lib/i18n';

// Your details, plus the session check from Milestone 3 (moved here from the
// old app home page).
export default function AccountPage() {
  const user = useAuthStore((state) => state.user);
  const business = useAuthStore((state) => state.business);
  const [check, setCheck] = useState({ state: 'idle', message: '' });

  // Calls a protected endpoint. If the access token has expired, the API layer
  // refreshes it silently and retries, so this should still succeed.
  const verifySession = async () => {
    setCheck({ state: 'loading', message: '' });
    try {
      const data = await getMe();
      setCheck({
        state: 'ok',
        message: t('The server sees you as {{email}} ({{role}}) in "{{business}}".', { email: data.user.email, role: data.user.role, business: data.business.name }),
      });
    } catch (error) {
      setCheck({ state: 'error', message: getErrorMessage(error) });
    }
  };

  return (
    <>
      <PageHeader title={t('Account')} description={t('Your details and your business.')} />

      <div className="max-w-2xl space-y-6">
        <section className="rounded-xl border bg-card p-6 shadow-card">
          <h2 className="font-heading text-lg font-bold">{t('Details')}</h2>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <Detail label={t('Name')} value={user?.name} />
            <Detail label={t('Email')} value={user?.email} />
            <Detail
              label={t('Role')}
              value={<span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold capitalize">{user?.role}</span>}
            />
            <Detail label={t('Business')} value={business?.name} />
            <Detail label={t('Currency')} value={business?.currency} />
          </dl>
        </section>

        <Preferences />

        <SignInSecurity />

        <section className="rounded-xl border bg-card p-6 shadow-card" aria-live="polite">
          <h2 className="font-heading text-lg font-bold">{t('Check my session')}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t('Calls a protected API endpoint with your access token.')}</p>
          <AppButton variant="secondary" className="mt-4" onClick={verifySession} loading={check.state === 'loading'}>
            {t('Verify with server')}
          </AppButton>

          {check.state === 'ok' && (
            <p className="mt-4 flex items-start gap-2 text-sm text-success">
              <ShieldCheck size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
              {check.message}
            </p>
          )}
          {check.state === 'error' && (
            <p className="mt-4 flex items-start gap-2 text-sm text-danger">
              <ShieldAlert size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
              {check.message}
            </p>
          )}
        </section>
      </div>
    </>
  );
}

function Detail({ label, value }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium">{value ?? '-'}</dd>
    </div>
  );
}
