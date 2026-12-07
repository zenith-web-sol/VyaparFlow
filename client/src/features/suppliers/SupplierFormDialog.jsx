import { useState } from 'react';
import { currencySymbol } from '@/lib/currency';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { getErrorMessage } from '@/lib/api';
import { formatINR } from '@/lib/utils';
import Dialog from '@/components/common/Dialog';
import TextField from '@/components/common/TextField';
import AppButton from '@/components/common/AppButton';
import { supplierFormSchema, supplierToFormValues, toPayload } from './schemas';
import { createSupplier, updateSupplier } from './suppliersApi';

// Add (supplier = null) or edit a supplier. onSaved(supplier, { isEdit }).
export default function SupplierFormDialog({ supplier, onClose, onSaved }) {
  const isEdit = Boolean(supplier);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(supplierFormSchema), defaultValues: supplierToFormValues(supplier) });
  const [formError, setFormError] = useState('');

  const onSubmit = async (values) => {
    setFormError('');
    try {
      const payload = toPayload(values, { create: !isEdit });
      const saved = isEdit ? await updateSupplier(supplier.id, payload) : await createSupplier(payload);
      onSaved(saved, { isEdit });
    } catch (error) {
      const details = error.response?.data?.details;
      let placed = false;
      if (Array.isArray(details)) {
        for (const item of details) {
          const field = item.field?.startsWith('address.') ? item.field.slice(8) : item.field;
          if (field) {
            setError(field, { type: 'server', message: item.message });
            placed = true;
          }
        }
      }
      if (!placed) setFormError(getErrorMessage(error));
    }
  };

  return (
    <Dialog title={isEdit ? 'Edit supplier' : 'Add supplier'} onClose={onClose} dismissible={!isSubmitting}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {formError && (
          <p role="alert" className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            {formError}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Supplier name" autoComplete="off" data-autofocus error={errors.name?.message} {...register('name')} />
          <TextField label="Company (optional)" autoComplete="off" error={errors.company?.message} {...register('company')} />
          <TextField label="Phone" type="tel" autoComplete="off" error={errors.phone?.message} {...register('phone')} />
          <TextField label="Email" type="email" autoComplete="off" error={errors.email?.message} {...register('email')} />
          <TextField
            className="sm:col-span-2"
            label="GSTIN (optional)"
            autoComplete="off"
            hint="15 characters, for example 09AAAAA0000A1Z5"
            error={errors.gstin?.message}
            {...register('gstin')}
          />
          <TextField className="sm:col-span-2" label="Address" autoComplete="off" error={errors.line1?.message} {...register('line1')} />
          <TextField label="City" autoComplete="off" error={errors.city?.message} {...register('city')} />
          <TextField label="State" autoComplete="off" error={errors.state?.message} {...register('state')} />
          <TextField label="PIN code" inputMode="numeric" autoComplete="off" error={errors.pincode?.message} {...register('pincode')} />
          {isEdit ? (
            <div className="rounded-md border bg-muted/50 px-3 py-2 text-sm">
              <p className="font-medium">You owe them: {formatINR(supplier.balance)}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                The balance goes up when you receive goods and down when you record a payment.
              </p>
            </div>
          ) : (
            <TextField
              label={`Opening balance (${currencySymbol()})`}
              inputMode="decimal"
              autoComplete="off"
              hint="What you already owe them today. It cannot be edited later."
              error={errors.openingBalance?.message}
              {...register('openingBalance')}
            />
          )}
        </div>

        <div>
          <label htmlFor="supplier-notes" className="mb-1.5 block text-sm font-medium">
            Notes (optional)
          </label>
          <textarea
            id="supplier-notes"
            rows={3}
            className="w-full rounded-md border border-field-border bg-card px-3 py-2 text-sm focus-visible:border-ring"
            {...register('notes')}
          />
          {errors.notes && (
            <p role="alert" className="mt-1.5 text-xs text-danger">
              {errors.notes.message}
            </p>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
          <AppButton variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </AppButton>
          <AppButton type="submit" loading={isSubmitting}>
            {isEdit ? 'Save changes' : 'Add supplier'}
          </AppButton>
        </div>
      </form>
    </Dialog>
  );
}
