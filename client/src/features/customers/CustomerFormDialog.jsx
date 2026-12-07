import { useState } from 'react';
import { currencySymbol } from '@/lib/currency';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { getErrorMessage } from '@/lib/api';
import { formatINR } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import { ROLES } from '@/lib/roles';
import Dialog from '@/components/common/Dialog';
import TextField from '@/components/common/TextField';
import AppButton from '@/components/common/AppButton';
import { customerFormSchema, customerToFormValues, toPayload } from './schemas';
import { createCustomer, updateCustomer } from './customersApi';

// Add (customer = null) or edit a customer. onSaved(customer, { isEdit }).
export default function CustomerFormDialog({ customer, onClose, onSaved }) {
  const isEdit = Boolean(customer);
  const isOwner = useAuthStore((state) => state.user?.role) === ROLES.OWNER;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(customerFormSchema), defaultValues: customerToFormValues(customer) });
  const [formError, setFormError] = useState('');

  const onSubmit = async (values) => {
    setFormError('');
    try {
      const payload = toPayload(values, { create: !isEdit, isOwner });
      const saved = isEdit ? await updateCustomer(customer.id, payload) : await createCustomer(payload);
      onSaved(saved, { isEdit });
    } catch (error) {
      const details = error.response?.data?.details;
      let placed = false;
      if (Array.isArray(details)) {
        for (const item of details) {
          // The server reports address fields as "address.city"; the form calls it "city".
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
    <Dialog title={isEdit ? 'Edit customer' : 'Add customer'} onClose={onClose} dismissible={!isSubmitting}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {formError && (
          <p role="alert" className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            {formError}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Customer name" autoComplete="off" data-autofocus error={errors.name?.message} {...register('name')} />
          <TextField label="Shop or company (optional)" autoComplete="off" error={errors.company?.message} {...register('company')} />
          <TextField label="Phone" type="tel" autoComplete="off" error={errors.phone?.message} {...register('phone')} />
          <TextField label="Email" type="email" autoComplete="off" error={errors.email?.message} {...register('email')} />
          <TextField
            className="sm:col-span-2"
            label="GSTIN (optional)"
            autoComplete="off"
            hint="15 characters, for example 22AAAAA0000A1Z5"
            error={errors.gstin?.message}
            {...register('gstin')}
          />
          <TextField className="sm:col-span-2" label="Address" autoComplete="off" error={errors.line1?.message} {...register('line1')} />
          <TextField label="City" autoComplete="off" error={errors.city?.message} {...register('city')} />
          <TextField label="State" autoComplete="off" error={errors.state?.message} {...register('state')} />
          <TextField label="PIN code" inputMode="numeric" autoComplete="off" error={errors.pincode?.message} {...register('pincode')} />
        </div>

        {isOwner && (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label={`Credit limit (${currencySymbol()})`}
              inputMode="decimal"
              autoComplete="off"
              hint="The most they may owe you. Leave blank for no limit."
              error={errors.creditLimit?.message}
              {...register('creditLimit')}
            />
            {isEdit ? (
              <div className="rounded-md border bg-muted/50 px-3 py-2 text-sm">
                <p className="font-medium">Owes you now: {formatINR(customer.balance)}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  The balance changes through orders and payments, so every change is recorded.
                </p>
              </div>
            ) : (
              <TextField
                label={`Opening balance (${currencySymbol()})`}
                inputMode="decimal"
                autoComplete="off"
                hint="What they already owe you today. It cannot be edited later."
                error={errors.openingBalance?.message}
                {...register('openingBalance')}
              />
            )}
          </div>
        )}

        <div>
          <label htmlFor="customer-notes" className="mb-1.5 block text-sm font-medium">
            Notes (optional)
          </label>
          <textarea
            id="customer-notes"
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
            {isEdit ? 'Save changes' : 'Add customer'}
          </AppButton>
        </div>
      </form>
    </Dialog>
  );
}
