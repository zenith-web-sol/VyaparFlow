import { useEffect, useMemo, useState } from 'react';
import { currencySymbol } from '@/lib/currency';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { toast } from '@/store/toastStore';
import { getErrorMessage } from '@/lib/api';
import { cn, formatINR, rupeesToPaise } from '@/lib/utils';
import PageHeader from '@/components/common/PageHeader';
import AppButton, { buttonStyles } from '@/components/common/AppButton';
import SelectField from '@/components/common/SelectField';
import TextField from '@/components/common/TextField';
import { PageSkeleton } from '@/components/common/Skeletons';
import { listCustomers } from '@/features/customers/customersApi';
import { METHOD_LABELS } from '@/features/suppliers/RecordPaymentDialog';
import { createOrder } from './ordersApi';
import SaleProductPicker from './SaleProductPicker';

const inputClass = 'h-11 w-full rounded-md border border-field-border bg-card px-3 text-sm focus-visible:border-ring';

const PAY_MODES = [
  { id: 'full', label: 'Paid in full' },
  { id: 'part', label: 'Part payment' },
  { id: 'credit', label: 'Pay later (credit)' },
];

export default function NewOrderPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [customers, setCustomers] = useState(null);
  const [customerId, setCustomerId] = useState(location.state?.customerId ?? '');
  const [lines, setLines] = useState([]); // { product, name, sku, unit, stock, price, quantity }
  const [payMode, setPayMode] = useState('full');
  const [amountPaid, setAmountPaid] = useState('');
  const [method, setMethod] = useState('cash');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({ lines: {} });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listCustomers({ status: 'active', limit: 100, sort: 'name' })
      .then((data) => !cancelled && setCustomers(data.items))
      .catch(() => !cancelled && setCustomers([]));
    return () => {
      cancelled = true;
    };
  }, []);

  const walkIn = !customerId;
  // A walk-in customer always pays in full.
  const mode = walkIn ? 'full' : payMode;

  const addProduct = (product) =>
    setLines((previous) => [...previous, { product: product.id, name: product.name, sku: product.sku, unit: product.unit, stock: product.stock, price: product.sellingPrice, quantity: '1' }]);
  const updateQuantity = (index, value) => setLines((previous) => previous.map((line, i) => (i === index ? { ...line, quantity: value } : line)));
  const removeLine = (index) => setLines((previous) => previous.filter((_, i) => i !== index));

  // Preview only: the server uses its own prices and adds tax.
  const subtotal = useMemo(
    () => lines.reduce((sum, line) => sum + (/^\d+$/.test(line.quantity) ? Number(line.quantity) * line.price : 0), 0),
    [lines]
  );

  const validate = () => {
    const next = { lines: {} };
    if (lines.length === 0) next.items = 'Add at least one product';
    lines.forEach((line, index) => {
      if (!/^\d+$/.test(line.quantity) || Number(line.quantity) < 1) next.lines[index] = 'Whole number, 1 or more';
      else if (Number(line.quantity) > line.stock) next.lines[index] = `Only ${line.stock} ${line.unit} in stock`;
    });
    if (mode === 'part') {
      const paise = rupeesToPaise(amountPaid);
      if (paise === null || paise < 1) next.amountPaid = 'Enter the amount received, like 500 or 500.50';
    }
    setErrors(next);
    return !next.items && !next.amountPaid && Object.keys(next.lines).length === 0;
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    if (!validate()) return;
    setSaving(true);
    const payload = {
      customer: customerId,
      items: lines.map((line) => ({ product: line.product, quantity: Number(line.quantity) })),
      notes: notes.trim(),
    };
    if (mode === 'full') Object.assign(payload, { payInFull: true, paymentMethod: method });
    else if (mode === 'part') Object.assign(payload, { amountPaid: rupeesToPaise(amountPaid), paymentMethod: method });
    else payload.amountPaid = 0;
    try {
      const order = await createOrder(payload);
      toast.success(`${order.number} created`);
      navigate(`/app/orders/${order.id}`, { replace: true });
    } catch (error) {
      const message = getErrorMessage(error);
      const details = error.response?.data?.details;
      if (Array.isArray(details) && details.some((item) => item.field === 'amountPaid')) setErrors((previous) => ({ ...previous, amountPaid: details.find((item) => item.field === 'amountPaid').message }));
      setFormError(message);
      setSaving(false);
    }
  };

  if (customers === null) return <PageSkeleton />;

  return (
    <>
      <Link to="/app/orders" className="mb-4 inline-flex h-11 items-center gap-2 text-sm font-medium text-primary hover:underline">
        <ArrowLeft size={16} aria-hidden="true" />
        All orders
      </Link>
      <PageHeader title="New order" description="Prices and tax come from your products. Stock goes down when you save." />

      <form onSubmit={onSubmit} noValidate className="space-y-6">
        {formError && (
          <p role="alert" className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            {formError}
          </p>
        )}

        <section aria-labelledby="o-customer" className="rounded-xl border bg-card p-6 shadow-card">
          <h2 id="o-customer" className="font-heading text-lg font-bold">Customer</h2>
          <div className="mt-4 max-w-md">
            <SelectField label="Who is buying?" value={customerId} onChange={(event) => setCustomerId(event.target.value)}>
              <option value="">Walk-in customer (pays now)</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                  {customer.company ? ` (${customer.company})` : ''}
                  {customer.balance > 0 ? ` - owes ${formatINR(customer.balance)}` : ''}
                </option>
              ))}
            </SelectField>
          </div>
        </section>

        <section aria-labelledby="o-items" className="rounded-xl border bg-card p-6 shadow-card">
          <h2 id="o-items" className="font-heading text-lg font-bold">Items</h2>
          <div className="mt-4">
            <SaleProductPicker excludeIds={lines.map((line) => line.product)} onPick={addProduct} />
          </div>
          {errors.items && <p role="alert" className="mt-3 text-sm text-danger">{errors.items}</p>}

          {lines.length > 0 && (
            <ul className="mt-5 space-y-4">
              {lines.map((line, index) => {
                const qty = /^\d+$/.test(line.quantity) ? Number(line.quantity) : 0;
                return (
                  <li key={line.product} className="rounded-lg border p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium">{line.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {line.sku} · {formatINR(line.price)} per {line.unit} · {line.stock} in stock
                        </p>
                      </div>
                      <button type="button" onClick={() => removeLine(index)} aria-label={`Remove ${line.name}`} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md hover:bg-muted">
                        <Trash2 size={18} aria-hidden="true" />
                      </button>
                    </div>
                    <div className="mt-3 grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor={`oqty-${index}`} className="mb-1.5 block text-sm font-medium">Quantity ({line.unit})</label>
                        <input id={`oqty-${index}`} inputMode="numeric" autoComplete="off" value={line.quantity} onChange={(event) => updateQuantity(index, event.target.value)} aria-invalid={Boolean(errors.lines[index])} aria-label={`Quantity of ${line.name}`} className={inputClass} />
                        {errors.lines[index] && <p role="alert" className="mt-1.5 text-xs text-danger">{errors.lines[index]}</p>}
                      </div>
                      <div>
                        <p className="mb-1.5 text-sm font-medium">Line amount before tax</p>
                        <p className="tabular flex h-11 items-center text-sm">{formatINR(qty * line.price)}</p>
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
            <span className="block text-xs text-muted-foreground">The final total, with tax, is worked out when you save.</span>
          </p>
        </section>

        <section aria-labelledby="o-pay" className="rounded-xl border bg-card p-6 shadow-card">
          <h2 id="o-pay" className="font-heading text-lg font-bold">Payment</h2>
          <div role="group" aria-label="How is this order paid?" className="mt-4 flex flex-wrap gap-2">
            {PAY_MODES.map((option) => {
              const disabled = walkIn && option.id !== 'full';
              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={disabled}
                  aria-pressed={mode === option.id}
                  onClick={() => setPayMode(option.id)}
                  className={cn(
                    'min-h-11 rounded-md border px-4 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50',
                    mode === option.id ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-muted'
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          {walkIn && <p className="mt-2 text-sm text-muted-foreground">Walk-in customers pay in full. Choose a customer to sell on credit.</p>}
          {mode === 'credit' && <p className="mt-2 text-sm text-muted-foreground">The whole total is added to what this customer owes you, if it stays within their credit limit.</p>}

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {mode === 'part' && <TextField label={`Amount received now (${currencySymbol()})`} inputMode="decimal" autoComplete="off" value={amountPaid} onChange={(event) => setAmountPaid(event.target.value)} error={errors.amountPaid} hint="The rest is added to what they owe." />}
            {mode !== 'credit' && (
              <SelectField label="Paid by" value={method} onChange={(event) => setMethod(event.target.value)}>
                {Object.entries(METHOD_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </SelectField>
            )}
          </div>
        </section>

        <section aria-labelledby="o-notes" className="rounded-xl border bg-card p-6 shadow-card">
          <h2 id="o-notes" className="font-heading text-lg font-bold">Notes</h2>
          <label htmlFor="o-notes-input" className="sr-only">Notes</label>
          <textarea id="o-notes-input" rows={2} maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} className="mt-3 w-full rounded-md border border-field-border bg-card px-3 py-2 text-sm focus-visible:border-ring" />
        </section>

        <div className="flex flex-wrap justify-end gap-2">
          <Link to="/app/orders" className={buttonStyles({ variant: 'secondary' })}>Cancel</Link>
          <AppButton type="submit" loading={saving}>Save order</AppButton>
        </div>
      </form>
    </>
  );
}
