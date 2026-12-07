import { useEffect, useState } from 'react';
import { currencySymbol } from '@/lib/currency';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ImagePlus, Package } from 'lucide-react';
import { getErrorMessage } from '@/lib/api';
import { rupeesToPaise } from '@/lib/utils';
import Dialog from '@/components/common/Dialog';
import TextField from '@/components/common/TextField';
import SelectField from '@/components/common/SelectField';
import AppButton from '@/components/common/AppButton';
import { productFormSchema, productToFormValues, toPayload } from './schemas';
import {
  createProduct,
  updateProduct,
  uploadProductImage,
  removeProductImage,
} from './productsApi';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

// Add (product = null) or edit a product, including its picture.
// onSaved(product, { isEdit, imageProblem }) runs after the data is saved.
export default function ProductFormDialog({ product, categories, onClose, onSaved }) {
  const isEdit = Boolean(product);
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(productFormSchema), defaultValues: productToFormValues(product) });

  const [formError, setFormError] = useState('');
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [preview, setPreview] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);

  // A temporary address for showing the chosen file before it is uploaded.
  useEffect(() => {
    if (!file) {
      setPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const shownImage = preview ?? (removeImage ? null : product?.image?.url ?? null);

  const sellingPaise = rupeesToPaise(watch('sellingPrice'));
  const costPaise = rupeesToPaise(watch('costPrice'));
  const belowCost = sellingPaise !== null && costPaise !== null && costPaise > 0 && sellingPaise < costPaise;

  const onFileChange = (event) => {
    const chosen = event.target.files?.[0];
    event.target.value = ''; // lets the same file be chosen again later
    if (!chosen) return;
    if (!IMAGE_TYPES.includes(chosen.type)) {
      setFileError('Choose a JPG, PNG or WebP image');
      return;
    }
    if (chosen.size > MAX_IMAGE_BYTES) {
      setFileError('The image must be 2 MB or smaller');
      return;
    }
    setFileError('');
    setFile(chosen);
    setRemoveImage(false);
  };

  const onSubmit = async (values) => {
    setFormError('');
    try {
      const payload = toPayload(values, { create: !isEdit });
      let saved = isEdit ? await updateProduct(product.id, payload) : await createProduct(payload);

      // The product is saved at this point. A failed image must not undo that,
      // so it is reported separately.
      let imageProblem = '';
      try {
        if (file) saved = await uploadProductImage(saved.id, file);
        else if (isEdit && removeImage && product.image) saved = await removeProductImage(saved.id);
      } catch (error) {
        imageProblem = getErrorMessage(error);
      }
      onSaved(saved, { isEdit, imageProblem });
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
      title={isEdit ? 'Edit product' : 'Add product'}
      onClose={onClose}
      dismissible={!isSubmitting}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {formError && (
          <p role="alert" className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            {formError}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            className="sm:col-span-2"
            label="Product name"
            autoComplete="off"
            data-autofocus
            error={errors.name?.message}
            {...register('name')}
          />
          <TextField
            label="SKU"
            autoComplete="off"
            hint="Your own code for this product. Must be unique."
            error={errors.sku?.message}
            {...register('sku')}
          />
          <SelectField label="Category" error={errors.category?.message} {...register('category')}>
            <option value="">No category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </SelectField>
          <TextField
            label={`Selling price (${currencySymbol()})`}
            inputMode="decimal"
            autoComplete="off"
            error={errors.sellingPrice?.message}
            {...register('sellingPrice')}
          />
          <TextField
            label={`Cost price (${currencySymbol()})`}
            inputMode="decimal"
            autoComplete="off"
            hint="What you pay for it. Only the owner can see this."
            error={errors.costPrice?.message}
            {...register('costPrice')}
          />
          <TextField label="Unit" autoComplete="off" hint="For example pcs, kg, box" error={errors.unit?.message} {...register('unit')} />
          <TextField
            label="Tax rate (%)"
            inputMode="decimal"
            autoComplete="off"
            hint="Leave blank to use your business default."
            error={errors.taxRate?.message}
            {...register('taxRate')}
          />

          {isEdit ? (
            <div className="rounded-md border bg-muted/50 px-3 py-2 text-sm">
              <p className="font-medium">Stock on hand: {product.stock}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Stock changes through stock adjustments and orders, so every change is recorded.
              </p>
            </div>
          ) : (
            <TextField
              label="Opening stock"
              inputMode="numeric"
              autoComplete="off"
              hint="How many you have right now."
              error={errors.stock?.message}
              {...register('stock')}
            />
          )}
          <TextField
            label="Low stock level"
            inputMode="numeric"
            autoComplete="off"
            hint="Warn me when stock is at or below this."
            error={errors.lowStockThreshold?.message}
            {...register('lowStockThreshold')}
          />
        </div>

        {belowCost && (
          <p className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning">
            The selling price is lower than the cost price, so you would lose money on each sale. You can still save it.
          </p>
        )}

        <div>
          <label htmlFor="product-description" className="mb-1.5 block text-sm font-medium">
            Description (optional)
          </label>
          <textarea
            id="product-description"
            rows={3}
            aria-invalid={errors.description ? 'true' : 'false'}
            aria-describedby={errors.description ? 'product-description-error' : undefined}
            className="w-full rounded-md border border-field-border bg-card px-3 py-2 text-sm focus-visible:border-ring"
            {...register('description')}
          />
          {errors.description && (
            <p id="product-description-error" role="alert" className="mt-1.5 text-xs text-danger">
              {errors.description.message}
            </p>
          )}
        </div>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Picture (optional)</legend>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted text-muted-foreground">
              {shownImage ? (
                <img src={shownImage} alt="Product preview" className="h-full w-full object-cover" />
              ) : (
                <Package size={24} aria-hidden="true" />
              )}
            </div>
            <div className="space-y-2">
              <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-md border border-field-border bg-card px-4 text-sm font-semibold hover:bg-muted focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring">
                <ImagePlus size={16} aria-hidden="true" />
                {shownImage ? 'Change picture' : 'Choose picture'}
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={onFileChange} className="sr-only" />
              </label>
              {shownImage && (
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setFile(null);
                      setRemoveImage(true);
                    }}
                    className="h-11 rounded-md px-2 text-sm text-danger hover:underline"
                  >
                    Remove picture
                  </button>
                </div>
              )}
              <p className="text-xs text-muted-foreground">JPG, PNG or WebP, up to 2 MB.</p>
            </div>
          </div>
          {fileError && (
            <p role="alert" className="mt-1.5 text-xs text-danger">
              {fileError}
            </p>
          )}
        </fieldset>

        <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
          <AppButton variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </AppButton>
          <AppButton type="submit" loading={isSubmitting}>
            {isEdit ? 'Save changes' : 'Add product'}
          </AppButton>
        </div>
      </form>
    </Dialog>
  );
}
