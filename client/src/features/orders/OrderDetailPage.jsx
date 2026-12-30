import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Download, Eye, XCircle } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import { ROLES } from '@/lib/roles';
import { getErrorMessage } from '@/lib/api';
import { formatDateTime, formatINR } from '@/lib/utils';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import AppButton, { buttonStyles } from '@/components/common/AppButton';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import DataTable from '@/components/common/DataTable';
import { PageSkeleton } from '@/components/common/Skeletons';
import { METHOD_LABELS } from '@/features/suppliers/RecordPaymentDialog';
import { getOrder, cancelOrder, downloadInvoice, viewInvoice } from './ordersApi';
import OrderStatusBadge from './OrderStatusBadge';

export default function OrderDetailPage() {
  const { id } = useParams();
  const isOwner = useAuthStore((state) => state.user?.role) === ROLES.OWNER;
  const [state, setState] = useState({ order: null, loading: true, error: '', notFound: false });
  const [cancelling, setCancelling] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [viewing, setViewing] = useState(false);

  const load = useCallback(async () => {
    setState((previous) => ({ ...previous, loading: true, error: '', notFound: false }));
    try {
      setState({ order: await getOrder(id), loading: false, error: '', notFound: false });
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
    <Link to="/app/orders" className="mb-4 inline-flex h-11 items-center gap-2 text-sm font-medium text-primary hover:underline">
      <ArrowLeft size={16} aria-hidden="true" />
      All orders
    </Link>
  );

  if (state.loading && !order) return <PageSkeleton />;
  if (!order) {
    return (
      <>
        {backLink}
        <EmptyState
          icon={AlertCircle}
          title={state.notFound ? 'Order not found' : 'Could not load this order'}
          description={state.notFound ? 'It may have been removed, or the link is wrong.' : state.error}
          action={state.notFound ? <Link to="/app/orders" className={buttonStyles({ variant: 'secondary' })}>Back to orders</Link> : <AppButton onClick={load}>Try again</AppButton>}
        />
      </>
    );
  }

  const runCancel = async () => {
    try {
      const updated = await cancelOrder(id);
      setState({ order: updated, loading: false, error: '', notFound: false });
      toast.success('Order cancelled and stock put back');
    } catch (error) {
      toast.error(getErrorMessage(error));
      load();
    }
    setCancelling(false);
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadInvoice(id, order.number);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
    setDownloading(false);
  };

  const handleView = async () => {
    setViewing(true);
    try {
      await viewInvoice(id);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
    setViewing(false);
  };

  const credit = order.total - order.amountPaid;
  const columns = [
    { key: 'item', header: 'Product', cell: (item) => (<><p className="font-medium">{item.name}</p><p className="text-xs text-muted-foreground">{item.sku}</p></>) },
    { key: 'qty', header: 'Quantity', align: 'right', className: 'tabular', cell: (item) => `${item.quantity} ${item.unit}` },
    { key: 'price', header: 'Price each', align: 'right', className: 'tabular', cell: (item) => formatINR(item.unitPrice) },
    { key: 'tax', header: 'Tax', align: 'right', className: 'tabular', cell: (item) => `${item.taxRate}% (${formatINR(item.taxAmount)})` },
    { key: 'total', header: 'Line total', align: 'right', className: 'tabular font-medium', cell: (item) => formatINR(item.lineTotal) },
  ];

  return (
    <>
      {backLink}
      <PageHeader
        title={order.number}
        description={<><OrderStatusBadge status={order.status} /> <span className="ms-2">Created {formatDateTime(order.createdAt)}</span></>}
        actions={
          <>
            <AppButton onClick={handleView} loading={viewing}>
              <Eye size={16} aria-hidden="true" />
              View invoice
            </AppButton>
            <AppButton variant="secondary" onClick={handleDownload} loading={downloading}>
              <Download size={16} aria-hidden="true" />
              Download
            </AppButton>
            {isOwner && order.status === 'completed' && (
              <AppButton variant="secondary" onClick={() => setCancelling(true)}>
                <XCircle size={16} aria-hidden="true" />
                Cancel order
              </AppButton>
            )}
          </>
        }
      />

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="oc-heading" className="rounded-xl border bg-card p-6 shadow-card">
          <h2 id="oc-heading" className="font-heading text-lg font-bold">Customer</h2>
          <p className="mt-3 font-medium">
            {order.customer?.id ? <Link to={`/app/customers/${order.customer.id}`} className="text-primary hover:underline">{order.customer.name}</Link> : 'Walk-in customer'}
          </p>
          {order.customer?.company && <p className="text-sm text-muted-foreground">{order.customer.company}</p>}
          {order.notes && <p className="mt-3 text-sm">{order.notes}</p>}
        </section>
        <section aria-labelledby="op-heading" className="rounded-xl border bg-card p-6 shadow-card">
          <h2 id="op-heading" className="font-heading text-lg font-bold">Payment</h2>
          <dl className="tabular mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Paid when ordered</dt><dd>{formatINR(order.amountPaid)}{order.paymentMethod ? ` (${METHOD_LABELS[order.paymentMethod] ?? order.paymentMethod})` : ''}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Sold on credit</dt><dd>{formatINR(credit)}</dd></div>
          </dl>
          {order.status === 'completed' && credit > 0 && <p className="mt-3 text-xs text-muted-foreground">Later payments are recorded on the customer, not on single orders.</p>}
          {order.status === 'cancelled' && order.cancelledAt && <p className="mt-3 text-sm">Cancelled {formatDateTime(order.cancelledAt)}. Stock was put back.</p>}
        </section>
      </div>

      <DataTable caption={`Items on ${order.number}`} columns={columns} rows={order.items} getRowKey={(item) => String(item.product?.id ?? item.product)} minWidth="40rem" />

      <dl className="tabular ms-auto mt-4 max-w-xs space-y-1 text-sm">
        <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd>{formatINR(order.subtotal)}</dd></div>
        <div className="flex justify-between"><dt className="text-muted-foreground">Tax</dt><dd>{formatINR(order.taxTotal)}</dd></div>
        <div className="flex justify-between border-t pt-2 font-heading text-lg font-bold"><dt>Total</dt><dd>{formatINR(order.total)}</dd></div>
      </dl>

      {cancelling && (
        <ConfirmDialog
          title={`Cancel ${order.number}?`}
          description={`The stock goes back on your shelves${credit > 0 && order.customer ? ` and ${formatINR(credit)} comes off what ${order.customer.name} owes` : ''}. Money already paid (${formatINR(order.amountPaid)}) is not refunded by VyaparFlow, so hand it back yourself. A cancelled order cannot be reopened.`}
          confirmLabel="Cancel order"
          onConfirm={runCancel}
          onClose={() => setCancelling(false)}
        />
      )}
    </>
  );
}
