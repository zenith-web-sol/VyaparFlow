import { useEffect, useMemo, useState } from 'react';
import { currencySymbol } from '@/lib/currency';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Trash2 } from 'lucide-react';
import { toast } from '@/store/toastStore';
import { getErrorMessage } from '@/lib/api';
import { formatINR, paiseToRupees, rupeesToPaise } from '@/lib/utils';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import AppButton, { buttonStyles } from '@/components/common/AppButton';
import SelectField from '@/components/common/SelectField';
import TextField from '@/components/common/TextField';
import { PageSkeleton } from '@/components/common/Skeletons';
import { listSuppliers } from '@/features/suppliers/suppliersApi';
import { createPurchase, getPurchase, updatePurchase } from './purchasesApi';
import ProductPicker from './ProductPicker';

const inputClass =
  'h-11 w-full rounded-md border border-field-border bg-card px-3 text-sm focus-visible:border-ring';

// One page for both "New purchase order" and "Edit purchase order".
export default function PurchaseFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [suppliers, setSuppliers] = useState([]);
  const [supplierId, setSupplierId] = useState(location.state?.supplierId ?? '');
  const [lines, setLines] = useState([]); // { product, name, sku, unit, quantity, unitCost } (strings for inputs)
  const [expectedDate, setExpectedDate] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({ lines: {} });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [supplierData, order] = await Promise.all([
          listSuppliers({ status: 'active', limit: 100, sort: 'name' }),
          isEdit ? getPurchase(id) : Promise.resolve(null),
        ]);
        if (cancelled) return;
        let list = supplierData.items;
        if (order) {
          if (order.status !== 'ordered') {
            setLoadError(`${order.number} is ${order.status}, so it can no longer be edited.`);
            return;
          }
          const current = order.supplier;
          if (current && !list.some((s) => s.id === (current.id ?? current))) list = [...list, current];
          setSupplierId(current?.id ?? current ?? '');
          setLines(
            order.items.map((item) => ({
              product: item.product?.id ?? item.product,
              name: item.name,
              sku: item.sku,
              unit: item.unit,
              quantity: String(item.quantity),
              unitCost: paiseToRupees(item.unitCost),
            }))
          );
          setExpectedDate(order.expectedDate ? String(order.expectedDate).slice(0, 10) : '');
          setNotes(order.notes ?? '');
        }
        setSuppliers(list);
      } catch (error) {
        if (!cancelled) setLoadError(getErrorMessage(error));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, isEdit]);

  const addProduct = (product) =>
    setLines((previous) => [
      ...previous,
      { product: product.id, name: product.name, sku: product.sku, unit: product.unit, quantity: '1', unitCost: paiseToRupees(product.costPrice ?? 0) },
    ]);
  const updateLine = (index, key, value) =>
    setLines((previous) => previous.map((line, i) => (i === index ? { ...line, [key]: value } : line)));
  const removeLine = (index) => setLines((previous) => previous.filter((_, i) => i !== index));

  // Preview only. The server works out tax and the real total.
  const subtotal = useMemo(
    () =>
      lines.reduce((sum, line) => {
        const cost = rupeesToPaise(line.unitCost);
        const qty = /^\d+$/.test(line.quantity) ? Number(line.quantity) : 0;
        return sum + (cost === null ? 0 : cost * qty);
      }, 0),
    [lines]
  );

  const validate = () => {
    const next = { lines: {} };
    if (!supplierId) next.supplier = 'Choose a supplier';
    if (lines.length === 0) next.items = 'Add at least one product';
    lines.forEach((line, index) => {
      const lineErrors = {};
      if (!/^\d+$/.test(line.quantity) || Number(line.quantity) < 1 || Number(line.quantity) > 1_000_000) {
        lineErrors.quantity = 'Whole number, 1 or more';
      }
      const cost = rupeesToPaise(line.unitCost);
      if (cost === null) lineErrors.unitCost = 'Enter a cost like 120 or 120.50';
      else if (cost > 1_000_000_000) lineErrors.unitCost = 'Cost is too large';
      if (Object.keys(lineErrors).length) next.lines[index] = lineErrors;
    });
    setErrors(next);
    return !next.supplier && !next.items && Object.keys(next.lines).length === 0;
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    if (!validate()) return;
    setSaving(true);
    const payload = {
      supplier: supplierId,
      items: lines.map((line) => ({ product: line.product, quantity: Number(line.quantity), unitCost: rupeesToPaise(line.unitCost) })),
      expectedDate,
      notes: notes.trim(),
    };
    try {
      const order = isEdit ? await updatePurchase(id, payload) : await createPurchase(payload);
      toast.success(isEdit ? 'Purchase order updated' : `${order.number} created`);
      navigate(`/app/purchases/${order.id}`, { replace: true });
    } catch (error) {
      setFormError(getErrorMessage(error));
      setSaving(false);
    }
  };

  const backTo = isEdit ? `/app/purchases/${id}` : '/app/purchases';
  const backLink = (
    <Link to={backTo} className="mb-4 inline-flex h-11 items-center gap-2 text-sm font-medium text-primary hover:underline">
      <ArrowLeft size={16} aria-hidden="true" />
      {isEdit ? 'Back to order' : 'All purchase orders'}
    </Link>
  );

  if (loading) return <PageSkeleton />;
  if (loadError) {
    return (
      <>
        {backLink}
        <EmptyState icon={AlertCircle} title="Cannot open this order" description={loadError} action={<Link to="/app/purchases" className={buttonStyles({ variant: 'secondary' })}>Back to purchase orders</Link>} />
      </>
    );
  }

  return (
    <>
      {backLink}
      <PageHeader title={isEdit ? 'Edit purchase order' : 'New purchase order'} description="Nothing changes in your stock until you mark the order as received." />

      <form onSubmit={onSubmit} noValidate className="space-y-6">
        {formError && (
          <p role="alert" className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            {formError}
          </p>
        )}

        <section aria-labelledby="po-supplier" className="rounded-xl border bg-card p-6 shadow-card">
          <h2 id="po-supplier" className="font-heading text-lg font-bold">Supplier</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <SelectField label="Supplier" value={supplierId} onChange={(event) => setSupplierId(event.target.value)} error={errors.supplier}>
              <option value="">Choose a supplier</option>
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                  {supplier.company ? ` (${supplier.company})` : ''}
                </option>
              ))}
            </SelectField>
            <TextField label="Expected delivery date (optional)" type="date" value={expectedDate} onChange={(event) => setExpectedDate(event.target.value)} />
          </div>
          {suppliers.length === 0 && (
            <p className="mt-3 text-sm text-muted-foreground">
              You have no active suppliers. <Link to="/app/suppliers" className="font-medium text-primary hover:underline">Add one first</Link>.
            </p>
          )}
        </section>

        <section aria-labelledby="po-items" className="rounded-xl border bg-card p-6 shadow-card">
          <h2 id="po-items" className="font-heading text-lg font-bold">Items</h2>
          <div className="mt-4">
            <ProductPicker excludeIds={lines.map((line) => line.product)} onPick={addProduct} />
          </div>
          {errors.items && <p role="alert" className="mt-3 text-sm text-danger">{errors.items}</p>}

          {lines.length > 0 && (
            <ul className="mt-5 space-y-4">
              {lines.map((line, index) => {
                const lineErrors = errors.lines[index] ?? {};
                const cost = rupeesToPaise(line.unitCost);
                const qty = /^\d+$/.test(line.quantity) ? Number(line.quantity) : 0;
                return (
                  <li key={line.product} className="rounded-lg border p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium">{line.name}</p>
                        <p className="text-xs text-muted-foreground">{line.sku}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeLine(index)}
                        aria-label={`Remove ${line.name}`}
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md hover:bg-muted"
                      >
                        <Trash2 size={18} aria-hidden="true" />
                      </button>
                    </div>
                    <div className="mt-3 grid gap-4 sm:grid-cols-3">
                      <div>
                        <label htmlFor={`qty-${index}`} className="mb-1.5 block text-sm font-medium">Quantity ({line.unit})</label>
                        <input id={`qty-${index}`} inputMode="numeric" autoComplete="off" value={line.quantity} onChange={(event) => updateLine(index, 'quantity', event.target.value)} aria-invalid={Boolean(lineErrors.quantity)} aria-label={`Quantity of ${line.name}`} className={inputClass} />
                        {lineErrors.quantity && <p role="alert" className="mt-1.5 text-xs text-danger">{lineErrors.quantity}</p>}
                      </div>
                      <div>
                        <label htmlFor={`cost-${index}`} className="mb-1.5 block text-sm font-medium">Cost per {line.unit} ({currencySymbol()})</label>
                        <input id={`cost-${index}`} inputMode="decimal" autoComplete="off" value={line.unitCost} onChange={(event) => updateLine(index, 'unitCost', event.target.value)} aria-invalid={Boolean(lineErrors.unitCost)} aria-label={`Cost per unit of ${line.name}`} className={inputClass} />
                        {lineErrors.unitCost && <p role="alert" className="mt-1.5 text-xs text-danger">{lineErrors.unitCost}</p>}
                      </div>
                      <div>
                        <p className="mb-1.5 text-sm font-medium">Line amount</p>
                        <p className="tabular flex h-11 items-center text-sm">{formatINR(cost === null ? 0 : cost * qty)}</p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <p aria-live="polite" className="mt-5 text-end text-sm">
            <span className="text-muted-foreground">Subtotal before tax: </span>
            <span className="tabular font-heading text-lg font-bold">{formatINR(subtotal)}</span>
            <span className="block text-xs text-muted-foreground">Tax is added by the server using each product&apos;s tax rate.</span>
          </p>
        </section>

        <section aria-labelledby="po-notes" className="rounded-xl border bg-card p-6 shadow-card">
          <h2 id="po-notes" className="font-heading text-lg font-bold">Notes</h2>
          <label htmlFor="po-notes-input" className="sr-only">Notes</label>
          <textarea id="po-notes-input" rows={3} maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} className="mt-3 w-full rounded-md border border-field-border bg-card px-3 py-2 text-sm focus-visible:border-ring" />
        </section>

        <div className="flex flex-wrap justify-end gap-2">
          <Link to={backTo} className={buttonStyles({ variant: 'secondary' })}>Cancel</Link>
          <AppButton type="submit" loading={saving}>{isEdit ? 'Save changes' : 'Create purchase order'}</AppButton>
        </div>
      </form>
    </>
  );
}
