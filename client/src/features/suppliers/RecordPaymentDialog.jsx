import { useState } from 'react';
import { currencySymbol } from '@/lib/currency';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { getErrorMessage } from '@/lib/api';
import { formatINR, rupeesToPaise } from '@/lib/utils';
import Dialog from '@/components/common/Dialog';
import TextField from '@/components/common/TextField';
import SelectField from '@/components/common/SelectField';
import AppButton from '@/components/common/AppButton';
import { recordPayment } from './suppliersApi';

export const METHOD_LABELS = { cash: 'Cash', upi: 'UPI', bank: 'Bank transfer', cheque: 'Cheque', other: 'Other' };

const schema = z.object({
  amount: z.string().trim().superRefine((value, ctx) => {
    const paise = rupeesToPaise(value);
    if (!value) ctx.addIssue({ code: 'custom', message: 'Amount is required' });
    else if (paise === null) ctx.addIssue({ code: 'custom', message: 'Enter an amount like 5000 or 5000.50' });
    else if (paise < 1) ctx.addIssue({ code: 'custom', message: 'Amount must be more than zero' });
  }),
  method: z.string().min(1, 'Choose how you paid'),
  note: z.string().trim().max(200, 'Note must be at most 200 characters'),
});

// Money you paid a supplier. onSaved({ supplier, payment }).
export default function RecordPaymentDialog({ supplier, onClose, onSaved }) {
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { amount: '', method: 'cash', note: '' } });
  const [formError, setFormError] = useState('');

  const paise = rupeesToPaise(watch('amount'));
  const tooMuch = paise !== null && paise > supplier.balance;

  const onSubmit = async (values) => {
    setFormError('');
    if (tooMuch) {
      setError('amount', { type: 'client', message: `You only owe ${formatINR(supplier.balance)}` });
      return;
    }
    try {
      onSaved(await recordPayment(supplier.id, { amount: rupeesToPaise(values.amount), method: values.method, ...(values.note && { note: values.note }) }));
    } catch (error) {
      setFormError(getErrorMessage(error));
    }
  };

  return (
    <Dialog
      title="Record a payment"
      description={`${supplier.name}. You owe them ${formatINR(supplier.balance)}.`}
      onClose={onClose}
      size="sm"
      dismissible={!isSubmitting}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {formError && (
          <p role="alert" className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            {formError}
          </p>
        )}
        <TextField label={`Amount paid (${currencySymbol()})`} inputMode="decimal" autoComplete="off" data-autofocus error={errors.amount?.message} {...register('amount')} />
        {paise !== null && !tooMuch && paise > 0 && (
          <p aria-live="polite" className="text-sm text-muted-foreground">
            You will then owe {formatINR(supplier.balance - paise)}.
          </p>
        )}
        <SelectField label="How did you pay?" error={errors.method?.message} {...register('method')}>
          {Object.entries(METHOD_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <TextField label="Note (optional)" autoComplete="off" error={errors.note?.message} {...register('note')} />
        <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
          <AppButton variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </AppButton>
          <AppButton type="submit" loading={isSubmitting} disabled={tooMuch}>
            Save payment
          </AppButton>
        </div>
      </form>
    </Dialog>
  );
}
