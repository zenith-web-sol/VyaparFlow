import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, Plus, SearchX, ShoppingCart } from 'lucide-react';
import { useApiList } from '@/hooks/useApiList';
import { cn, formatDateTime, formatINR } from '@/lib/utils';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import AppButton, { buttonStyles } from '@/components/common/AppButton';
import DataTable from '@/components/common/DataTable';
import Pagination from '@/components/common/Pagination';
import SelectField from '@/components/common/SelectField';
import TextField from '@/components/common/TextField';
import { TableSkeleton } from '@/components/common/Skeletons';
import { listOrders } from './ordersApi';
import OrderStatusBadge from './OrderStatusBadge';

export default function OrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') ?? '';
  const status = searchParams.get('status') ?? '';
  const from = searchParams.get('from') ?? '';
  const to = searchParams.get('to') ?? '';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const hasFilters = Boolean(q || status || from || to);

  const setParam = useCallback(
    (key, value) =>
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          if (value) next.set(key, value);
          else next.delete(key);
          if (key !== 'page') next.delete('page');
          return next;
        },
        { replace: true }
      ),
    [setSearchParams]
  );

  const [searchText, setSearchText] = useState(q);
  useEffect(() => {
    if (searchText.trim() === q) return undefined;
    const timer = setTimeout(() => setParam('q', searchText.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchText, q, setParam]);

  const apiParams = useMemo(
    () => ({ page, limit: 20, search: q || undefined, status: status || undefined, from: from || undefined, to: to || undefined }),
    [page, q, status, from, to]
  );
  const list = useApiList(listOrders, apiParams);

  const pages = list.data?.pagination.pages ?? 1;
  useEffect(() => {
    if (list.data && !list.loading && page > pages) setParam('page', pages > 1 ? String(pages) : '');
  }, [list.data, list.loading, page, pages, setParam]);

  const items = list.data?.items ?? [];

  const columns = [
    {
      key: 'number',
      header: 'Order',
      cell: (order) => (
        <Link to={`/app/orders/${order.id}`} className="font-medium text-primary underline-offset-2 hover:underline">
          {order.number}
        </Link>
      ),
    },
    { key: 'customer', header: 'Customer', cell: (order) => order.customer?.name ?? <span className="text-muted-foreground">Walk-in customer</span> },
    { key: 'date', header: 'Date', className: 'text-muted-foreground', cell: (order) => formatDateTime(order.createdAt) },
    { key: 'status', header: 'Status', cell: (order) => <OrderStatusBadge status={order.status} /> },
    { key: 'total', header: 'Total', align: 'right', className: 'tabular font-medium', cell: (order) => formatINR(order.total) },
    {
      key: 'due',
      header: 'On credit',
      align: 'right',
      className: 'tabular text-muted-foreground',
      cell: (order) => (order.status === 'cancelled' || order.total === order.amountPaid ? '-' : formatINR(order.total - order.amountPaid)),
    },
  ];

  const newButton = (
    <Link to="/app/orders/new" className={buttonStyles({})}>
      <Plus size={16} aria-hidden="true" />
      New order
    </Link>
  );

  return (
    <>
      <PageHeader title="Orders" description="Every sale, with what was paid and what is still owed." actions={newButton} />

      <form role="search" aria-label="Filter orders" onSubmit={(event) => event.preventDefault()} className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="order-search" className="mb-1.5 block text-sm font-medium">
            Order number
          </label>
          <input
            id="order-search"
            type="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="For example INV-000012"
            autoComplete="off"
            className="h-11 w-full rounded-md border border-field-border bg-card px-3 text-sm placeholder:text-muted-foreground focus-visible:border-ring"
          />
        </div>
        <SelectField label="Status" value={status} onChange={(event) => setParam('status', event.target.value)}>
          <option value="">All orders</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </SelectField>
        <TextField label="From date" type="date" value={from} onChange={(event) => setParam('from', event.target.value)} />
        <TextField label="To date" type="date" value={to} onChange={(event) => setParam('to', event.target.value)} />
      </form>

      {!list.data && list.loading && <TableSkeleton rows={6} columns={6} />}

      {list.error && <EmptyState icon={AlertCircle} title="Could not load orders" description={list.error} action={<AppButton onClick={list.reload}>Try again</AppButton>} />}

      {list.data && !list.error && items.length === 0 &&
        (hasFilters ? (
          <EmptyState
            icon={SearchX}
            title="No orders match"
            description="Try a different order number, status or date range."
            action={
              <AppButton
                variant="secondary"
                onClick={() => {
                  setSearchText('');
                  setSearchParams({}, { replace: true });
                }}
              >
                Clear filters
              </AppButton>
            }
          />
        ) : (
          <EmptyState icon={ShoppingCart} title="No orders yet" description="Make your first sale. Stock and the customer's balance update by themselves." action={newButton} />
        ))}

      {list.data && !list.error && items.length > 0 && (
        <div aria-busy={list.loading} className={cn('transition-opacity', list.loading && 'opacity-60')}>
          <DataTable caption="Orders" columns={columns} rows={items} getRowKey={(order) => order.id} minWidth="46rem" />
          <Pagination pagination={list.data.pagination} onPageChange={(next) => setParam('page', next > 1 ? String(next) : '')} />
        </div>
      )}
    </>
  );
}
