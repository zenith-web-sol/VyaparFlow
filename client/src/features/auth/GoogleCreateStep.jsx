import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuthStore } from '@/store/authStore';
import AppButton from '@/components/common/AppButton';
import TextField from '@/components/common/TextField';
import AuthLayout from './AuthLayout';
import FormBanner from './FormBanner';
import { businessNameSchema } from './schemas';
import { applyServerErrors } from './formErrors';
import { getErrorMessage } from '@/lib/api';
import { t } from '@/lib/i18n';

// A Google account with no workspace: confirm and name the business.
export default function GoogleCreateStep({ profile, onBack }) {
  const googleRegister = useAuthStore((state) => state.googleRegister);
  const [formError, setFormError] = useState('');

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(businessNameSchema), defaultValues: { businessName: '' } });

  const onSubmit = async ({ businessName }) => {
    setFormError('');
    try {
      await googleRegister({ idToken: profile.idToken, businessName });
    } catch (error) {
      if (error.response?.status === 409) setFormError(getErrorMessage(error));
      else applyServerErrors(error, setError, setFormError);
    }
  };

  return (
    <AuthLayout
      title={t('Create your workspace')}
      subtitle={t('There is no VyaparFlow account for {{email}} yet. Name your business to create one with this Google account.', { email: profile.email })}
      footer={
        <button type="button" onClick={onBack} className="font-medium text-primary underline underline-offset-4">
          {t('Back to log in')}
        </button>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <FormBanner>{formError}</FormBanner>
        <TextField
          label={t('Business name')}
          autoComplete="organization"
          placeholder={t('Sharma Traders')}
          error={errors.businessName?.message}
          autoFocus
          {...register('businessName')}
        />
        <AppButton type="submit" loading={isSubmitting} className="w-full">
          {isSubmitting ? t('Creating...') : t('Create workspace')}
        </AppButton>
      </form>
    </AuthLayout>
  );
}
