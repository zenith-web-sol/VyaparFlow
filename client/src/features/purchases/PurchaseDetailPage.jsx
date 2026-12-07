import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, PackageCheck, Pencil, XCircle } from 'lucide-react';
import { toast } from '@/store/toastStore';
import { getErrorMessage } from '@/lib/api';
import { formatDateTime, formatINR } from '@/lib/utils';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import AppButton, { buttonStyles } from '@/components/common/AppButton';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import DataTable from '@/components/common/DataTable';
import { PageSkeleton } from '@/components/common/Skeletons';
import { getPurchase, receivePurchase, cancelPurchase } from './purchasesApi';
import StatusBadge from './StatusBadge';

export default function PurchaseDetailPage() {
  const { id } = useParams();
  const [state, setState] = useState({ order: null, loading: true, error: '', notFound: false });
  const [action, setAction] = useState(null); // 'receive' | 'cancel'

  const load = useCallback(async () => {
    setState((previous) => ({ ...previous, loading: true, error: '', notFound: false }));
    try {
      setState({ order: await getPurchase(id), loading: false, error: '', notFound: false });
    } catch (error) {
      const notFound = error.response?.status === 404 || error.response?.status === 400;
      setState({ order: null, loading: false, error: getErrorMessage(error), notFound });
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const { order } = state;

  const backLink = (
    <Link to="/app/purchases" className="mb-4 inline-flex h-11 items-center gap-2 text-sm font-medium text-primary hover:underline">
      <ArrowLeft size={16} aria-hidden="true" />
      All purchase orders
    </Link>
  );

  if (state.loading && !order) return <PageSkeleton />;
  if (!order) {
    return (
      <>
        {backLink}
        <EmptyState
          icon={AlertCircle}
          title={state.notFound ? 'Purchase order not found' : 'Could not load this order'}
          description={state.notFound ? 'It may have been removed, or the link is wrong.' : state.error}
          action={state.notFound ? <Link to="/app/purchases" className={buttonStyles({ variant: 'secondary' })}>Back to purchase orders</Link> : <AppButton onClick={load}>Try again</AppButton>}
        />
      </>
    );
  }

  const run = async () => {
    const current = action;
    try {
      const updated = await (current === 'receive' ? receivePurchase(id) : cancelPurchase(id));
      setState((previous) => ({ ...previous, order: updated }));
      toast.success(current === 'receive' ? 'Goods received and stock updated' : 'Purchase order cancelled');
    } catch (error) {
      toast.error(getErrorMessage(error));
      load(); // someone else may have changed it; show the real state
    }
    setAction(null);
  };

  const columns = [
    { key: 'item', header: 'Product', cell: (item) => (<><p className="font-medium">{item.name}</p><p className="text-xs text-muted-foreground">{item.sku}</p></>) },
    { key: 'qty', header: 'Quantity', align: 'right', className: 'tabular', cell: (item) => `${item.quantity} ${item.unit}` },
    { key: 'cost', header: 'Cost each', align: 'right', className: 'tabular', cell: (item) => formatINR(item.unitCost) },
    { key: 'tax', header: 'Tax', align: 'right', className: 'tabular', cell: (item) => `${item.taxRate}% (${formatINR(item.taxAmount)})` },
    { key: 'total', header: 'Line total', align: 'right', className: 'tabular font-medium', cell: (item) => formatINR(item.lineTotal) },
  ];

  const supplier = order.supplier;
  const isOrdered = order.status === 'ordered';

  return (
    <>
      {backLink}
      <PageHeader
        title={order.number}
        description={<><StatusBadge status={order.status} /> <span className="ms-2">Created {formatDateTime(order.createdAt)}</span></>}
        actions={
          isOrdered && (
            <>
              <AppButton onClick={() => setAction('receive')}>
                <PackageCheck size={16} aria-hidden="true" />
                Mark as received
              </AppButton>
              <Link to={`/app/purchases/${order.id}/edit`} className={buttonStyles({ variant: 'secondary' })}>
                <Pencil size={16} aria-hidden="true" />
                Edit
              </Link>
              <AppButton variant="secondary" onClick={() => setAction('cancel')}>
                <XCircle size={16} aria-hidden="true" />
                Cancel order
              </AppButton>
            </>
          )
        }
      />

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="sup-heading" className="rounded-xl border bg-card p-6 shadow-card">
          <h2 id="sup-heading" className="font-heading text-lg font-bold">Supplier</h2>
          <p className="mt-3 font-medium">
            {supplier?.id ? <Link to={`/app/suppliers/${supplier.id}`} className="text-primary hover:underline">{supplier.name}</Link> : supplier?.name ?? '-'}
          </p>
          {supplier?.company && <p className="text-sm text-muted-foreground">{supplier.company}</p>}
        </section>
        <section aria-labelledby="det-heading" className="rounded-xl border bg-card p-6 shadow-card">
          <h2 id="det-heading" className="font-heading text-lg font-bold">Details</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Expected delivery</dt><dd>{order.expectedDate ? new Date(order.expectedDate).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '-'}</dd></div>
            {order.receivedAt && <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Received</dt><dd>{formatDateTime(order.receivedAt)}</dd></div>}
            {order.cancelledAt && <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Cancelled</dt><dd>{formatDateTime(order.cancelledAt)}</dd></div>}
            {order.notes && <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Notes</dt><dd className="text-end">{order.notes}</dd></div>}
          </dl>
        </section>
      </div>

      <DataTable caption={`Items on ${order.number}`} columns={columns} rows={order.items} getRowKey={(item) => String(item.product?.id ?? item.product)} minWidth="40rem" />

      <dl className="tabular ms-auto mt-4 max-w-xs space-y-1 text-sm">
        <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd>{formatINR(order.subtotal)}</dd></div>
        <div className="flex justify-between"><dt className="text-muted-foreground">Tax</dt><dd>{formatINR(order.taxTotal)}</dd></div>
        <div className="flex justify-between border-t pt-2 font-heading text-lg font-bold"><dt>Total</dt><dd>{formatINR(order.total)}</dd></div>
      </dl>

      {action === 'receive' && (
        <ConfirmDialog
          title={`Mark ${order.number} as received?`}
          description={`This adds the goods to your stock and increases what you owe ${supplier?.name ?? 'the supplier'} by ${formatINR(order.total)}. It cannot be undone.`}
          confirmLabel="Mark as received"
          onConfirm={run}
          onClose={() => setAction(null)}
        />
      )}
      {action === 'cancel' && (
        <ConfirmDialog
          title={`Cancel ${order.number}?`}
          description="Nothing was added to your stock, so nothing is reversed. A cancelled order cannot be reopened."
          confirmLabel="Cancel order"
          onConfirm={run}
          onClose={() => setAction(null)}
        />
      )}
    </>
  );
}
