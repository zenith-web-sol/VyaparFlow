import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, Archive, ArchiveRestore, ArrowLeft, Banknote, Pencil } from 'lucide-react';
import { toast } from '@/store/toastStore';
import { getErrorMessage } from '@/lib/api';
import { formatDateTime, formatINR } from '@/lib/utils';
import { useApiList } from '@/hooks/useApiList';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import AppButton, { buttonStyles } from '@/components/common/AppButton';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import DataTable from '@/components/common/DataTable';
import Pagination from '@/components/common/Pagination';
import { PageSkeleton } from '@/components/common/Skeletons';
import { getSupplier, archiveSupplier, restoreSupplier, listPayments } from './suppliersApi';
import { listPurchases } from '../purchases/purchasesApi';
import StatusBadge from '../purchases/StatusBadge';
import SupplierFormDialog from './SupplierFormDialog';
import RecordPaymentDialog, { METHOD_LABELS } from './RecordPaymentDialog';

export default function SupplierDetailPage() {
  const { id } = useParams();
  const [state, setState] = useState({ supplier: null, loading: true, error: '', notFound: false });
  const [editing, setEditing] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [paying, setPaying] = useState(false);
  const [paymentPage, setPaymentPage] = useState(1);

  const load = useCallback(async () => {
    setState((previous) => ({ ...previous, loading: true, error: '', notFound: false }));
    try {
      const supplier = await getSupplier(id);
      setState({ supplier, loading: false, error: '', notFound: false });
    } catch (error) {
      const notFound = error.response?.status === 404 || error.response?.status === 400;
      setState({ supplier: null, loading: false, error: getErrorMessage(error), notFound });
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const paymentParams = useMemo(() => ({ supplierId: id, page: paymentPage, limit: 10 }), [id, paymentPage]);
  const payments = useApiList(listPayments, paymentParams);
  const orderParams = useMemo(() => ({ supplier: id, limit: 5 }), [id]);
  const orders = useApiList(listPurchases, orderParams);

  const { supplier } = state;

  const backLink = (
    <Link to="/app/suppliers" className="mb-4 inline-flex h-11 items-center gap-2 text-sm font-medium text-primary hover:underline">
      <ArrowLeft size={16} aria-hidden="true" />
      All suppliers
    </Link>
  );

  if (state.loading && !supplier) return <PageSkeleton />;

  if (!supplier) {
    return (
      <>
        {backLink}
        <EmptyState
          icon={AlertCircle}
          title={state.notFound ? 'Supplier not found' : 'Could not load this supplier'}
          description={state.notFound ? 'It may have been removed, or the link is wrong.' : state.error}
          action={
            state.notFound ? (
              <Link to="/app/suppliers" className={buttonStyles({ variant: 'secondary' })}>
                Back to suppliers
              </Link>
            ) : (
              <AppButton onClick={load}>Try again</AppButton>
            )
          }
        />
      </>
    );
  }

  const setArchived = async (archive) => {
    try {
      const updated = await (archive ? archiveSupplier(id) : restoreSupplier(id));
      setState((previous) => ({ ...previous, supplier: updated }));
      toast.success(archive ? 'Supplier archived' : 'Supplier restored');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
    setArchiving(false);
  };

  const address = [supplier.address?.line1, supplier.address?.city, supplier.address?.state, supplier.address?.pincode]
    .filter(Boolean)
    .join(', ');

  const paymentColumns = [
    { key: 'date', header: 'Date', cell: (payment) => formatDateTime(payment.createdAt) },
    { key: 'method', header: 'Method', cell: (payment) => METHOD_LABELS[payment.method] ?? payment.method },
    { key: 'note', header: 'Note', className: 'text-muted-foreground', cell: (payment) => payment.note || '-' },
    { key: 'amount', header: 'Amount', align: 'right', className: 'tabular font-medium', cell: (payment) => formatINR(payment.amount) },
  ];

  const orderColumns = [
    {
      key: 'number',
      header: 'Order',
      cell: (order) => (
        <Link to={`/app/purchases/${order.id}`} className="font-medium text-primary hover:underline">
          {order.number}
        </Link>
      ),
    },
    { key: 'date', header: 'Date', cell: (order) => formatDateTime(order.createdAt) },
    { key: 'status', header: 'Status', cell: (order) => <StatusBadge status={order.status} /> },
    { key: 'total', header: 'Total', align: 'right', className: 'tabular', cell: (order) => formatINR(order.total) },
  ];

  return (
    <>
      {backLink}
      <PageHeader
        title={supplier.name}
        description={
          <>
            {supplier.company}
            {!supplier.isActive && (
              <span className="ms-2 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-foreground">Archived</span>
            )}
          </>
        }
        actions={
          <>
            <AppButton onClick={() => setPaying(true)} disabled={supplier.balance <= 0}>
              <Banknote size={16} aria-hidden="true" />
              Record payment
            </AppButton>
            <AppButton variant="secondary" onClick={() => setEditing(true)}>
              <Pencil size={16} aria-hidden="true" />
              Edit
            </AppButton>
            {supplier.isActive ? (
              <AppButton variant="secondary" onClick={() => setArchiving(true)}>
                <Archive size={16} aria-hidden="true" />
                Archive
              </AppButton>
            ) : (
              <AppButton variant="secondary" onClick={() => setArchived(false)}>
                <ArchiveRestore size={16} aria-hidden="true" />
                Restore
              </AppButton>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="owe-heading" className="rounded-xl border bg-card p-6 shadow-card">
          <h2 id="owe-heading" className="font-heading text-lg font-bold">
            Account
          </h2>
          <p className="mt-4 text-sm text-muted-foreground">You owe this supplier</p>
          <p className="tabular font-heading text-3xl font-extrabold">{supplier.balance > 0 ? formatINR(supplier.balance) : 'Nothing'}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            Goes up when you receive a purchase order, and down when you record a payment.
          </p>
        </section>

        <section aria-labelledby="contact-heading" className="rounded-xl border bg-card p-6 shadow-card">
          <h2 id="contact-heading" className="font-heading text-lg font-bold">
            Contact
          </h2>
          <dl className="mt-4 space-y-3 text-sm">
            <Row label="Phone">{supplier.phone || '-'}</Row>
            <Row label="Email">{supplier.email || '-'}</Row>
            <Row label="GSTIN">{supplier.gstin || '-'}</Row>
            <Row label="Address">{address || '-'}</Row>
            {supplier.notes && <Row label="Notes">{supplier.notes}</Row>}
          </dl>
        </section>
      </div>

      <section aria-labelledby="orders-heading" className="mt-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="orders-heading" className="font-heading text-lg font-bold">
            Recent purchase orders
          </h2>
          <Link to="/app/purchases/new" state={{ supplierId: supplier.id }} className={buttonStyles({ variant: 'secondary' })}>
            New purchase order
          </Link>
        </div>
        {orders.error && <p role="alert" className="text-sm text-danger">{orders.error}</p>}
        {orders.data && orders.data.items.length === 0 && (
          <p className="rounded-xl border bg-card px-5 py-6 text-sm text-muted-foreground">No purchase orders for this supplier yet.</p>
        )}
        {orders.data && orders.data.items.length > 0 && (
          <DataTable caption="Recent purchase orders" columns={orderColumns} rows={orders.data.items} getRowKey={(order) => order.id} minWidth="30rem" />
        )}
      </section>

      <section aria-labelledby="payments-heading" className="mt-8">
        <h2 id="payments-heading" className="mb-3 font-heading text-lg font-bold">
          Payments you made
        </h2>
        {payments.error && <p role="alert" className="text-sm text-danger">{payments.error}</p>}
        {payments.data && payments.data.items.length === 0 && (
          <p className="rounded-xl border bg-card px-5 py-6 text-sm text-muted-foreground">No payments recorded yet.</p>
        )}
        {payments.data && payments.data.items.length > 0 && (
          <>
            <DataTable caption="Payments made to this supplier" columns={paymentColumns} rows={payments.data.items} getRowKey={(payment) => payment.id} minWidth="30rem" />
            <Pagination pagination={payments.data.pagination} onPageChange={setPaymentPage} />
          </>
        )}
      </section>

      {editing && (
        <SupplierFormDialog
          supplier={supplier}
          onClose={() => setEditing(false)}
          onSaved={(updated) => {
            setState((previous) => ({ ...previous, supplier: updated }));
            setEditing(false);
            toast.success('Supplier updated');
          }}
        />
      )}

      {paying && (
        <RecordPaymentDialog
          supplier={supplier}
          onClose={() => setPaying(false)}
          onSaved={({ supplier: updated }) => {
            setState((previous) => ({ ...previous, supplier: updated }));
            setPaying(false);
            setPaymentPage(1);
            payments.reload();
            toast.success('Payment recorded');
          }}
        />
      )}

      {archiving && (
        <ConfirmDialog
          title={`Archive ${supplier.name}?`}
          description="They disappear from new purchase orders. Past orders keep them, and you can restore them any time."
          confirmLabel="Archive"
          onConfirm={() => setArchived(true)}
          onClose={() => setArchiving(false)}
        />
      )}
    </>
  );
}

function Row({ label, children }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}
