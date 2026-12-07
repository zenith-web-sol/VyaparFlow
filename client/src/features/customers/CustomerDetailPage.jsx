import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, Archive, ArchiveRestore, ArrowLeft, Banknote, Pencil, Plus } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import { ROLES } from '@/lib/roles';
import { getErrorMessage } from '@/lib/api';
import { formatDateTime, formatINR } from '@/lib/utils';
import { useApiList } from '@/hooks/useApiList';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import AppButton, { buttonStyles } from '@/components/common/AppButton';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import { PageSkeleton } from '@/components/common/Skeletons';
import DataTable from '@/components/common/DataTable';
import Pagination from '@/components/common/Pagination';
import { listOrders } from '@/features/orders/ordersApi';
import OrderStatusBadge from '@/features/orders/OrderStatusBadge';
import { METHOD_LABELS } from '@/features/suppliers/RecordPaymentDialog';
import { getCustomer, archiveCustomer, restoreCustomer, listPayments } from './customersApi';
import CustomerPaymentDialog from './CustomerPaymentDialog';
import CustomerFormDialog from './CustomerFormDialog';
import BalanceText from './BalanceText';

export default function CustomerDetailPage() {
  const { id } = useParams();
  const isOwner = useAuthStore((state) => state.user?.role) === ROLES.OWNER;
  const [state, setState] = useState({ customer: null, loading: true, error: '', notFound: false });
  const [editing, setEditing] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [paying, setPaying] = useState(false);
  const [paymentPage, setPaymentPage] = useState(1);

  const load = useCallback(async () => {
    setState((previous) => ({ ...previous, loading: true, error: '', notFound: false }));
    try {
      const customer = await getCustomer(id);
      setState({ customer, loading: false, error: '', notFound: false });
    } catch (error) {
      const notFound = error.response?.status === 404 || error.response?.status === 400;
      setState({ customer: null, loading: false, error: getErrorMessage(error), notFound });
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const orderParams = useMemo(() => ({ customer: id, limit: 10 }), [id]);
  const orders = useApiList(listOrders, orderParams);
  const paymentParams = useMemo(() => ({ customerId: id, page: paymentPage, limit: 10 }), [id, paymentPage]);
  const payments = useApiList(listPayments, paymentParams);

  const { customer } = state;

  const backLink = (
    <Link to="/app/customers" className="mb-4 inline-flex h-11 items-center gap-2 text-sm font-medium text-primary hover:underline">
      <ArrowLeft size={16} aria-hidden="true" />
      All customers
    </Link>
  );

  if (state.loading && !customer) return <PageSkeleton />;

  if (!customer) {
    return (
      <>
        {backLink}
        <EmptyState
          icon={AlertCircle}
          title={state.notFound ? 'Customer not found' : 'Could not load this customer'}
          description={state.notFound ? 'It may have been removed, or the link is wrong.' : state.error}
          action={
            state.notFound ? (
              <Link to="/app/customers" className={buttonStyles({ variant: 'secondary' })}>
                Back to customers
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
      const updated = await (archive ? archiveCustomer(id) : restoreCustomer(id));
      setState((previous) => ({ ...previous, customer: updated }));
      toast.success(archive ? 'Customer archived' : 'Customer restored');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
    setArchiving(false);
  };

  const address = [customer.address?.line1, customer.address?.city, customer.address?.state, customer.address?.pincode]
    .filter(Boolean)
    .join(', ');
  const available = customer.creditLimit == null ? null : Math.max(0, customer.creditLimit - customer.balance);

  return (
    <>
      {backLink}
      <PageHeader
        title={customer.name}
        description={
          <>
            {customer.company}
            {!customer.isActive && (
              <span className="ms-2 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-foreground">Archived</span>
            )}
          </>
        }
        actions={
          <>
            <Link to="/app/orders/new" state={{ customerId: customer.id }} className={buttonStyles({})}>
              <Plus size={16} aria-hidden="true" />
              New order
            </Link>
            <AppButton variant="secondary" onClick={() => setPaying(true)} disabled={customer.balance <= 0}>
              <Banknote size={16} aria-hidden="true" />
              Record payment
            </AppButton>
            <AppButton variant="secondary" onClick={() => setEditing(true)}>
              <Pencil size={16} aria-hidden="true" />
              Edit
            </AppButton>
            {isOwner &&
              (customer.isActive ? (
                <AppButton variant="secondary" onClick={() => setArchiving(true)}>
                  <Archive size={16} aria-hidden="true" />
                  Archive
                </AppButton>
              ) : (
                <AppButton variant="secondary" onClick={() => setArchived(false)}>
                  <ArchiveRestore size={16} aria-hidden="true" />
                  Restore
                </AppButton>
              ))}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="account-heading" className="rounded-xl border bg-card p-6 shadow-card">
          <h2 id="account-heading" className="font-heading text-lg font-bold">
            Account
          </h2>
          <dl className="mt-4 space-y-4 text-sm">
            <Row label="Balance">
              <BalanceText customer={customer} />
            </Row>
            <Row label="Credit limit">{customer.creditLimit == null ? 'No limit' : formatINR(customer.creditLimit)}</Row>
            {available !== null && <Row label="Credit available">{formatINR(available)}</Row>}
          </dl>
        </section>

        <section aria-labelledby="contact-heading" className="rounded-xl border bg-card p-6 shadow-card">
          <h2 id="contact-heading" className="font-heading text-lg font-bold">
            Contact
          </h2>
          <dl className="mt-4 space-y-4 text-sm">
            <Row label="Phone">
              {customer.phone ? (
                <a href={`tel:${customer.phone.replace(/\s/g, '')}`} className="text-primary hover:underline">
                  {customer.phone}
                </a>
              ) : (
                '-'
              )}
            </Row>
            <Row label="Email">
              {customer.email ? (
                <a href={`mailto:${customer.email}`} className="break-all text-primary hover:underline">
                  {customer.email}
                </a>
              ) : (
                '-'
              )}
            </Row>
            <Row label="GSTIN">{customer.gstin || '-'}</Row>
            <Row label="Address">{address || '-'}</Row>
          </dl>
        </section>

        {customer.notes && (
          <section aria-labelledby="notes-heading" className="rounded-xl border bg-card p-6 shadow-card lg:col-span-2">
            <h2 id="notes-heading" className="font-heading text-lg font-bold">
              Notes
            </h2>
            <p className="mt-3 whitespace-pre-line text-sm">{customer.notes}</p>
          </section>
        )}

        <section aria-labelledby="history-heading" className="lg:col-span-2">
          <h2 id="history-heading" className="mb-3 font-heading text-lg font-bold">
            Purchase history
          </h2>
          {orders.error && <p role="alert" className="text-sm text-danger">{orders.error}</p>}
          {orders.data && orders.data.items.length === 0 && (
            <p className="rounded-xl border bg-card px-5 py-6 text-sm text-muted-foreground">No orders for this customer yet.</p>
          )}
          {orders.data && orders.data.items.length > 0 && (
            <>
              <DataTable
                caption="Orders by this customer"
                columns={[
                  { key: 'number', header: 'Order', cell: (order) => <Link to={`/app/orders/${order.id}`} className="font-medium text-primary hover:underline">{order.number}</Link> },
                  { key: 'date', header: 'Date', className: 'text-muted-foreground', cell: (order) => formatDateTime(order.createdAt) },
                  { key: 'status', header: 'Status', cell: (order) => <OrderStatusBadge status={order.status} /> },
                  { key: 'total', header: 'Total', align: 'right', className: 'tabular font-medium', cell: (order) => formatINR(order.total) },
                ]}
                rows={orders.data.items}
                getRowKey={(order) => order.id}
                minWidth="30rem"
              />
              {orders.data.pagination.total > orders.data.items.length && (
                <p className="mt-2 text-sm text-muted-foreground">
                  Showing the latest {orders.data.items.length} of {orders.data.pagination.total} orders.{' '}
                  <Link to="/app/orders" className="text-primary hover:underline">See all orders</Link>
                </p>
              )}
            </>
          )}
        </section>

        <section aria-labelledby="payments-heading" className="lg:col-span-2">
          <h2 id="payments-heading" className="mb-3 font-heading text-lg font-bold">
            Payments received
          </h2>
          {payments.error && <p role="alert" className="text-sm text-danger">{payments.error}</p>}
          {payments.data && payments.data.items.length === 0 && (
            <p className="rounded-xl border bg-card px-5 py-6 text-sm text-muted-foreground">No later payments recorded yet. Money paid when an order was made is shown on that order.</p>
          )}
          {payments.data && payments.data.items.length > 0 && (
            <>
              <DataTable
                caption="Payments received from this customer"
                columns={[
                  { key: 'date', header: 'Date', cell: (payment) => formatDateTime(payment.createdAt) },
                  { key: 'method', header: 'Method', cell: (payment) => METHOD_LABELS[payment.method] ?? payment.method },
                  { key: 'note', header: 'Note', className: 'text-muted-foreground', cell: (payment) => payment.note || '-' },
                  { key: 'amount', header: 'Amount', align: 'right', className: 'tabular font-medium', cell: (payment) => formatINR(payment.amount) },
                ]}
                rows={payments.data.items}
                getRowKey={(payment) => payment.id}
                minWidth="30rem"
              />
              <Pagination pagination={payments.data.pagination} onPageChange={setPaymentPage} />
            </>
          )}
        </section>
      </div>

      {paying && (
        <CustomerPaymentDialog
          customer={customer}
          onClose={() => setPaying(false)}
          onSaved={({ customer: updated }) => {
            setState((previous) => ({ ...previous, customer: updated }));
            setPaying(false);
            setPaymentPage(1);
            payments.reload();
            toast.success('Payment recorded');
          }}
        />
      )}

      {editing && (
        <CustomerFormDialog
          customer={customer}
          onClose={() => setEditing(false)}
          onSaved={(updated) => {
            setState((previous) => ({ ...previous, customer: updated }));
            setEditing(false);
            toast.success('Customer updated');
          }}
        />
      )}

      {archiving && (
        <ConfirmDialog
          title={`Archive ${customer.name}?`}
          description="They disappear from your customer list and from new orders. Past orders keep them, and you can restore them any time."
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
    <div className="flex items-start justify-between gap-4">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-end font-medium">{children}</dd>
    </div>
  );
}
