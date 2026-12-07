import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuthStore } from '@/store/authStore';
import AppButton from '@/components/common/AppButton';
import TextField from '@/components/common/TextField';
import AuthLayout from './AuthLayout';
import { registerSchema } from './schemas';
import { applyServerErrors } from './formErrors';
import FormBanner from './FormBanner';
import GoogleButton, { OrDivider } from './GoogleButton';
import GoogleCreateStep from './GoogleCreateStep';
import { t } from '@/lib/i18n';

export default function RegisterPage() {
  const registerAccount = useAuthStore((state) => state.register);
  const [formError, setFormError] = useState('');
  const [googleProfile, setGoogleProfile] = useState(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { businessName: '', name: '', email: '', password: '', confirmPassword: '' },
  });

  const onSubmit = async ({ confirmPassword, ...details }) => {
    // confirmPassword is only a typo check, so it is never sent to the server.
    setFormError('');
    try {
      await registerAccount(details);
    } catch (error) {
      applyServerErrors(error, setError, setFormError);
    }
  };

  if (googleProfile) {
    return <GoogleCreateStep profile={googleProfile} onBack={() => setGoogleProfile(null)} />;
  }

  return (
    <AuthLayout
      title={t('Create your workspace')}
      subtitle={t('Set up your business and your owner account.')}
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-primary underline underline-offset-4">
            {t('Log in')}
          </Link>
        </>
      }
    >
      <GoogleButton
        label={t('Sign up with Google')}
        onToken={(profile) => setGoogleProfile(profile)}
        onError={(error) => setFormError(error.message)}
      />
      <OrDivider />

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <FormBanner>{formError}</FormBanner>

        <TextField
          label={t('Business name')}
          autoComplete="organization"
          placeholder={t('Sharma Traders')}
          error={errors.businessName?.message}
          {...register('businessName')}
        />
        <TextField
          label={t('Your name')}
          autoComplete="name"
          placeholder={t('Ravi Sharma')}
          error={errors.name?.message}
          {...register('name')}
        />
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
          autoComplete="new-password"
          hint={t('At least 8 characters, with a letter and a number.')}
          error={errors.password?.message}
          {...register('password')}
        />
        <TextField
          label={t('Confirm password')}
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <AppButton type="submit" loading={isSubmitting} className="w-full">
          {isSubmitting ? t('Creating account...') : t('Create account')}
        </AppButton>
      </form>
    </AuthLayout>
  );
}
