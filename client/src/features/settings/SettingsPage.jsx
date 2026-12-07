import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import { getErrorMessage } from '@/lib/api';
import PageHeader from '@/components/common/PageHeader';
import Preferences from '@/features/preferences/Preferences';
import AppButton from '@/components/common/AppButton';
import TextField from '@/components/common/TextField';
import { updateBusiness } from './settingsApi';
import { t } from '@/lib/i18n';

// Mirrors server/src/validators/business.validators.js. The server checks again.
const schema = z.object({
  name: z.string().trim().min(2, 'Business name must be at least 2 characters').max(100, 'Business name is too long'),
  phone: z.string().trim().refine((v) => v === '' || /^\+?[\d\s-]{7,15}$/.test(v), 'Enter a valid phone number'),
  email: z.string().trim().refine((v) => v === '' || z.string().email().safeParse(v).success, 'Enter a valid email address'),
  taxId: z.string().trim().refine((v) => v === '' || /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/i.test(v), 'Enter a valid 15-character GSTIN'),
  line1: z.string().trim().max(150, 'Address is too long'),
  city: z.string().trim().max(60, 'City is too long'),
  state: z.string().trim().max(60, 'State is too long'),
  pincode: z.string().trim().max(12, 'PIN code is too long'),
  taxLabel: z.string().trim().min(1, 'Tax name is required').max(20, 'Tax name must be at most 20 characters'),
  taxRate: z
    .string()
    .trim()
    .refine((v) => /^\d{1,3}(\.\d{1,2})?$/.test(v) && Number(v) <= 100, 'Enter a rate from 0 to 100, like 18 or 12.5'),
  invoicePrefix: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9-]{1,10}$/, 'Use 1 to 10 letters, numbers or dashes'),
  invoiceNote: z.string().trim().max(300, 'Note must be at most 300 characters'),
});

const toFormValues = (business) => ({
  name: business?.name ?? '',
  phone: business?.phone ?? '',
  email: business?.email ?? '',
  taxId: business?.taxId ?? '',
  line1: business?.address?.line1 ?? '',
  city: business?.address?.city ?? '',
  state: business?.address?.state ?? '',
  pincode: business?.address?.pincode ?? '',
  taxLabel: business?.taxConfig?.label ?? 'GST',
  taxRate: String(business?.taxConfig?.defaultRate ?? 0),
  invoicePrefix: business?.invoicePrefix ?? 'INV',
  invoiceNote: business?.invoiceNote ?? '',
});

// The server reports "address.city" or "taxConfig.defaultRate"; the form uses flat names.
const FIELD_MAP = { 'taxConfig.defaultRate': 'taxRate', 'taxConfig.label': 'taxLabel' };
const toFormField = (field) => FIELD_MAP[field] ?? (field?.startsWith('address.') ? field.slice(8) : field);

export default function SettingsPage() {
  const business = useAuthStore((state) => state.business);
  const setBusiness = useAuthStore((state) => state.setBusiness);
  const [formError, setFormError] = useState('');
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({ resolver: zodResolver(schema), defaultValues: toFormValues(business) });

  const onSubmit = async (values) => {
    setFormError('');
    try {
      const updated = await updateBusiness({
        name: values.name,
        phone: values.phone,
        email: values.email,
        taxId: values.taxId.toUpperCase(),
        address: { line1: values.line1, city: values.city, state: values.state, pincode: values.pincode },
        taxConfig: { label: values.taxLabel, defaultRate: Number(values.taxRate) },
        invoicePrefix: values.invoicePrefix.toUpperCase(),
        invoiceNote: values.invoiceNote,
      });
      setBusiness(updated);
      reset(toFormValues(updated));
      toast.success(t('Settings saved'));
    } catch (error) {
      const details = error.response?.data?.details;
      let placed = false;
      if (Array.isArray(details)) {
        for (const item of details) {
          const field = toFormField(item.field);
          if (field && field in schema.shape) {
            setError(field, { type: 'server', message: item.message });
            placed = true;
          }
        }
      }
      if (!placed) setFormError(getErrorMessage(error));
    }
  };

  return (
    <>
      <PageHeader title={t('Settings')} description={t('Your business details, tax and invoice options.')} />

      <div className="mb-6 max-w-3xl">
        <Preferences />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="max-w-3xl space-y-6">
        {formError && (
          <p role="alert" className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            {formError}
          </p>
        )}

        <section aria-labelledby="s-business" className="rounded-xl border bg-card p-6 shadow-card">
          <h2 id="s-business" className="font-heading text-lg font-bold">{t('Business details')}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t('These are printed at the top of every invoice.')}</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <TextField className="sm:col-span-2" label={t('Business name')} autoComplete="organization" error={errors.name?.message} {...register('name')} />
            <TextField label={t('Phone')} type="tel" autoComplete="off" error={errors.phone?.message} {...register('phone')} />
            <TextField label={t('Email')} type="email" autoComplete="off" error={errors.email?.message} {...register('email')} />
            <TextField className="sm:col-span-2" label={t('GSTIN (optional)')} autoComplete="off" hint={t('15 characters. With a GSTIN your invoices are headed “Tax invoice”.')} error={errors.taxId?.message} {...register('taxId')} />
            <TextField className="sm:col-span-2" label={t('Address')} autoComplete="off" error={errors.line1?.message} {...register('line1')} />
            <TextField label={t('City')} autoComplete="off" error={errors.city?.message} {...register('city')} />
            <TextField label={t('State')} autoComplete="off" error={errors.state?.message} {...register('state')} />
            <TextField label={t('PIN code')} inputMode="numeric" autoComplete="off" error={errors.pincode?.message} {...register('pincode')} />
          </div>
        </section>

        <section aria-labelledby="s-tax" className="rounded-xl border bg-card p-6 shadow-card">
          <h2 id="s-tax" className="font-heading text-lg font-bold">{t('Tax')}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('The default rate is used for products that have no tax rate of their own. It applies to new orders only; old orders keep the rate they were made with.')}
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <TextField label={t('Tax name')} autoComplete="off" error={errors.taxLabel?.message} {...register('taxLabel')} />
            <TextField label={t('Default tax rate (%)')} inputMode="decimal" autoComplete="off" error={errors.taxRate?.message} {...register('taxRate')} />
          </div>
        </section>

        <section aria-labelledby="s-invoice" className="rounded-xl border bg-card p-6 shadow-card">
          <h2 id="s-invoice" className="font-heading text-lg font-bold">{t('Invoices')}</h2>
          <div className="mt-4 grid gap-4">
            <TextField
              className="max-w-xs"
              label={t('Invoice number prefix')}
              autoComplete="off"
              hint={t('Used for new orders, like INV-000042. Numbers keep counting up; they never restart.')}
              error={errors.invoicePrefix?.message}
              {...register('invoicePrefix')}
            />
            <div>
              <label htmlFor="invoice-note" className="mb-1.5 block text-sm font-medium">
                {t('Note at the bottom of every invoice (optional)')}
              </label>
              <textarea
                id="invoice-note"
                rows={3}
                maxLength={300}
                className="w-full rounded-md border border-field-border bg-card px-3 py-2 text-sm focus-visible:border-ring"
                {...register('invoiceNote')}
              />
              <p className="mt-1 text-xs text-muted-foreground">{t('For example bank details, payment terms or a thank-you line.')}</p>
              {errors.invoiceNote && (
                <p role="alert" className="mt-1.5 text-xs text-danger">
                  {errors.invoiceNote.message}
                </p>
              )}
            </div>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-end gap-3">
          {!isDirty && <span className="text-sm text-muted-foreground">{t('No unsaved changes')}</span>}
          <AppButton type="submit" loading={isSubmitting} disabled={!isDirty}>
            {t('Save settings')}
          </AppButton>
        </div>
      </form>
    </>
  );
}
