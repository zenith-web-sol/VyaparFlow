import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import AppButton from '@/components/common/AppButton';
import TextField from '@/components/common/TextField';
import AuthLayout from './AuthLayout';
import CodeField from './CodeField';
import ResendCode from './ResendCode';
import FormBanner from './FormBanner';
import { forgotSchema, resetSchema } from './schemas';
import { forgotPassword, resetPassword } from './authApi';
import { applyServerErrors } from './formErrors';
import { getErrorMessage } from '@/lib/api';
import { toast } from '@/store/toastStore';
import { t } from '@/lib/i18n';

const BackToLogin = () => (
  <Link to="/login" className="font-medium text-primary underline underline-offset-4">
    {t('Back to log in')}
  </Link>
);

// Step 1: email. Step 2: code + new password. The server answers step 1 the
// same way for every email, so this page cannot be used to find out who has an
// account. People who signed up with Google can also set a password here.
export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(null); // { email, challengeToken }
  return sent ? <ResetStep sent={sent} /> : <EmailStep onSent={setSent} />;
}

function EmailStep({ onSent }) {
  const [formError, setFormError] = useState('');
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(forgotSchema), defaultValues: { email: '' } });

  const onSubmit = async ({ email }) => {
    setFormError('');
    try {
      const { challengeToken } = await forgotPassword(email);
      onSent({ email, challengeToken });
    } catch (error) {
      applyServerErrors(error, setError, setFormError);
    }
  };

  return (
    <AuthLayout title={t('Forgot your password?')} subtitle={t('Enter your email and we will send you a code to set a new one.')} footer={<BackToLogin />}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <FormBanner>{formError}</FormBanner>
        <TextField
          label={t('Email')}
          type="email"
          autoComplete="email"
          placeholder={t('you@business.com')}
          autoFocus
          error={errors.email?.message}
          {...register('email')}
        />
        <AppButton type="submit" loading={isSubmitting} className="w-full">
          {isSubmitting ? t('Sending...') : t('Send code')}
        </AppButton>
      </form>
    </AuthLayout>
  );
}

function ResetStep({ sent }) {
  const navigate = useNavigate();
  const [formError, setFormError] = useState('');
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(resetSchema), defaultValues: { code: '', password: '', confirmPassword: '' } });

  const onSubmit = async ({ code, password }) => {
    setFormError('');
    try {
      await resetPassword({ challengeToken: sent.challengeToken, code, password });
      toast.success(t('Password changed. Log in with your new password.'));
      navigate('/login', { replace: true });
    } catch (error) {
      if (error.response?.status === 400 && !Array.isArray(error.response?.data?.details)) {
        setError('code', { type: 'server', message: getErrorMessage(error) });
      } else {
        applyServerErrors(error, setError, setFormError);
      }
    }
  };

  return (
    <AuthLayout
      title={t('Set a new password')}
      subtitle={t('If {{email}} has an account, we sent it a 6-digit code. It works for 10 minutes.', { email: sent.email })}
      footer={<BackToLogin />}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <FormBanner>{formError}</FormBanner>
        <CodeField error={errors.code?.message} autoFocus {...register('code')} />
        <TextField
          label={t('New password')}
          type="password"
          autoComplete="new-password"
          hint={t('At least 8 characters, with a letter and a number.')}
          error={errors.password?.message}
          {...register('password')}
        />
        <TextField
          label={t('Confirm new password')}
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <AppButton type="submit" loading={isSubmitting} className="w-full">
          {isSubmitting ? t('Saving...') : t('Change password')}
        </AppButton>
        <ResendCode challengeToken={sent.challengeToken} />
      </form>
    </AuthLayout>
  );
}
