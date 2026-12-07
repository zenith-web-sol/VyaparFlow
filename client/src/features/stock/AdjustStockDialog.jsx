import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import Dialog from '@/components/common/Dialog';
import TextField from '@/components/common/TextField';
import SelectField from '@/components/common/SelectField';
import AppButton from '@/components/common/AppButton';
import { adjustStock } from './stockApi';
import { REASON_LABELS, REASONS_IN, REASONS_OUT } from './stockLabels';

// Mirrors server/src/validators/stock.validators.js. The server decides in the end.
const schema = z.object({
  direction: z.enum(['in', 'out']),
  quantity: z.string().trim().regex(/^[1-9]\d{0,9}$/, 'Enter a whole number, 1 or more'),
  reason: z.string().min(1, 'Choose a reason'),
  note: z.string().trim().max(300, 'Note must be at most 300 characters'),
});

const DIRECTIONS = [
  { value: 'in', label: 'Add stock' },
  { value: 'out', label: 'Remove stock' },
];

// onSaved({ product, movement }) runs after the change is recorded.
export default function AdjustStockDialog({ product, onClose, onSaved }) {
  const {
    register,
    handleSubmit,
    setError,
    resetField,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { direction: 'in', quantity: '', reason: '', note: '' },
  });
  const [formError, setFormError] = useState('');

  const direction = watch('direction');
  const quantityText = watch('quantity');
  const quantity = /^[1-9]\d{0,9}$/.test(quantityText.trim()) ? Number(quantityText) : null;
  const after = quantity === null ? null : product.stock + (direction === 'in' ? quantity : -quantity);
  const tooMany = after !== null && after < 0;

  // The list of reasons depends on add / remove, so start again when it changes.
  useEffect(() => {
    resetField('reason', { defaultValue: '' });
  }, [direction, resetField]);

  const reasons = direction === 'in' ? REASONS_IN : REASONS_OUT;

  const onSubmit = async (values) => {
    setFormError('');
    if (tooMany) {
      setError('quantity', { type: 'client', message: `You only have ${product.stock} ${product.unit} in stock` });
      return;
    }
    try {
      const result = await adjustStock(product.id, {
        direction: values.direction,
        quantity: Number(values.quantity),
        reason: values.reason,
        ...(values.note && { note: values.note }),
      });
      onSaved(result);
    } catch (error) {
      const details = error.response?.data?.details;
      let placed = false;
      if (Array.isArray(details)) {
        for (const item of details) {
          if (item.field) {
            setError(item.field, { type: 'server', message: item.message });
            placed = true;
          }
        }
      }
      if (!placed) setFormError(getErrorMessage(error));
    }
  };

  return (
    <Dialog
      title="Adjust stock"
      description={`${product.name} (${product.sku}). In stock now: ${product.stock} ${product.unit}.`}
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

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">What happened?</legend>
          {/* Two ordinary buttons, so Tab reaches both. Space or Enter chooses one. */}
          <div className="grid grid-cols-2 gap-2">
            {DIRECTIONS.map((option) => {
              const selected = direction === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setValue('direction', option.value)}
                  className={cn(
                    'h-11 rounded-md border px-3 text-sm font-semibold transition-colors',
                    selected
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-field-border bg-card hover:bg-muted'
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <TextField
          label={`Quantity (${product.unit})`}
          inputMode="numeric"
          autoComplete="off"
          data-autofocus
          error={errors.quantity?.message}
          {...register('quantity')}
        />

        {quantity !== null && (
          <p aria-live="polite" className={tooMany ? 'text-sm text-danger' : 'text-sm text-muted-foreground'}>
            {tooMany
              ? `You only have ${product.stock} ${product.unit}, so you cannot remove ${quantity}.`
              : `Stock will change from ${product.stock} to ${after} ${product.unit}.`}
          </p>
        )}

        <SelectField label="Reason" error={errors.reason?.message} {...register('reason')}>
          <option value="">Choose a reason</option>
          {reasons.map((reason) => (
            <option key={reason} value={reason}>
              {REASON_LABELS[reason]}
            </option>
          ))}
        </SelectField>

        <div>
          <label htmlFor="adjust-note" className="mb-1.5 block text-sm font-medium">
            Note (optional)
          </label>
          <textarea
            id="adjust-note"
            rows={2}
            maxLength={300}
            className="w-full rounded-md border border-field-border bg-card px-3 py-2 text-sm focus-visible:border-ring"
            {...register('note')}
          />
          {errors.note && (
            <p role="alert" className="mt-1.5 text-xs text-danger">
              {errors.note.message}
            </p>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
          <AppButton variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </AppButton>
          <AppButton type="submit" loading={isSubmitting} disabled={tooMany}>
            Save adjustment
          </AppButton>
        </div>
      </form>
    </Dialog>
  );
}
