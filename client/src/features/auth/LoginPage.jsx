import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuthStore } from '@/store/authStore';
import AppButton from '@/components/common/AppButton';
import TextField from '@/components/common/TextField';
import AuthLayout from './AuthLayout';
import CodeField from './CodeField';
import ResendCode from './ResendCode';
import FormBanner from './FormBanner';
import GoogleButton, { OrDivider } from './GoogleButton';
import GoogleCreateStep from './GoogleCreateStep';
import { googleEnabled } from '@/lib/firebase';
import { loginSchema, codeSchema } from './schemas';
import { applyServerErrors } from './formErrors';
import { getErrorMessage } from '@/lib/api';
import { t } from '@/lib/i18n';

const RegisterFooter = () => (
  <>
    {t('New to VyaparFlow?')}{' '}
    <Link to="/register" className="font-medium text-primary underline underline-offset-4">
      {t('Create an account')}
    </Link>
  </>
);

// Three steps in one page:
//   credentials -> (emailed code, only if two-step verification is on)
//   Google account that has no workspace yet -> ask for a business name
// On success the store becomes "authenticated" and <GuestRoute> sends the
// person onward (to the page they wanted, or the app home).
export default function LoginPage() {
  const [step, setStep] = useState({ name: 'credentials' });
  const [formError, setFormError] = useState('');

  if (step.name === 'code') {
    return (
      <CodeStep
        challengeToken={step.challengeToken}
        email={step.email}
        onBack={() => setStep({ name: 'credentials' })}
      />
    );
  }

  if (step.name === 'google-create') {
    return <GoogleCreateStep profile={step.profile} onBack={() => setStep({ name: 'credentials' })} />;
  }

  return <CredentialsStep step={step} setStep={setStep} formError={formError} setFormError={setFormError} />;
}

function CredentialsStep({ setStep, formError, setFormError }) {
  const login = useAuthStore((state) => state.login);
  const googleLogin = useAuthStore((state) => state.googleLogin);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });

  const onSubmit = async (values) => {
    setFormError('');
    try {
      const next = await login(values);
      if (next?.requiresOtp) setStep({ name: 'code', challengeToken: next.challengeToken, email: values.email });
    } catch (error) {
      applyServerErrors(error, setError, setFormError);
    }
  };

  const onGoogle = async (profile) => {
    setFormError('');
    try {
      await googleLogin(profile.idToken);
    } catch (error) {
      const data = error.response?.data;
      if (error.response?.status === 404 && data?.details?.code === 'NO_ACCOUNT') {
        setStep({ name: 'google-create', profile });
      } else if (error.response?.status === 409 && data?.details?.code === 'EMAIL_HAS_PASSWORD_ACCOUNT') {
        setFormError(
          `${t(data.message)} ${t('Log in with your password below, then connect Google from Account > Sign-in security.')}`
        );
      } else {
        setFormError(getErrorMessage(error));
      }
    }
  };

  return (
    <AuthLayout title={t('Welcome back')} subtitle={t('Log in to manage your business.')} footer={<RegisterFooter />}>
      {(googleEnabled || formError) && (
        <div className="mb-5 space-y-5">
          <FormBanner>{formError}</FormBanner>
          <GoogleButton onToken={onGoogle} onError={(error) => setFormError(error.message)} />
        </div>
      )}
      <OrDivider />

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <TextField
          label={t('Email')}
          type="email"
          autoComplete="email"
          placeholder={t('you@business.com')}
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label={t('Password')}
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <div className="-mt-2 text-end text-sm">
          <Link to="/forgot-password" className="font-medium text-primary underline underline-offset-4">
            {t('Forgot password?')}
          </Link>
        </div>

        <AppButton type="submit" loading={isSubmitting} className="w-full">
          {isSubmitting ? t('Logging in...') : t('Log in')}
        </AppButton>
      </form>
    </AuthLayout>
  );
}

function CodeStep({ challengeToken, email, onBack }) {
  const verifyLogin = useAuthStore((state) => state.verifyLogin);
  const [formError, setFormError] = useState('');

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(codeSchema), defaultValues: { code: '' } });

  const onSubmit = async ({ code }) => {
    setFormError('');
    try {
      await verifyLogin({ challengeToken, code });
    } catch (error) {
      // "incorrect or expired" is about the code box; a 429 or outage goes in the banner.
      if (error.response?.status === 400 || error.response?.status === 401) {
        setError('code', { type: 'server', message: getErrorMessage(error) });
      } else {
        setFormError(getErrorMessage(error));
      }
    }
  };

  return (
    <AuthLayout
      title={t('Check your email')}
      subtitle={t('We sent a 6-digit code to {{email}}. It works for 10 minutes.', { email })}
      footer={
        <button type="button" onClick={onBack} className="font-medium text-primary underline underline-offset-4">
          {t('Back to log in')}
        </button>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <FormBanner>{formError}</FormBanner>
        <CodeField error={errors.code?.message} data-autofocus autoFocus {...register('code')} />
        <AppButton type="submit" loading={isSubmitting} className="w-full">
          {isSubmitting ? t('Checking...') : t('Verify and log in')}
        </AppButton>
        <ResendCode challengeToken={challengeToken} />
      </form>
    </AuthLayout>
  );
}
