import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, ClipboardList, Plus, SearchX } from 'lucide-react';
import { useApiList } from '@/hooks/useApiList';
import { cn, formatDateTime, formatINR } from '@/lib/utils';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import AppButton, { buttonStyles } from '@/components/common/AppButton';
import DataTable from '@/components/common/DataTable';
import Pagination from '@/components/common/Pagination';
import SelectField from '@/components/common/SelectField';
import { TableSkeleton } from '@/components/common/Skeletons';
import { listPurchases } from './purchasesApi';
import StatusBadge from './StatusBadge';

export default function PurchasesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') ?? '';
  const status = searchParams.get('status') ?? '';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const hasFilters = Boolean(q || status);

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

  const apiParams = useMemo(() => ({ page, limit: 20, search: q || undefined, status: status || undefined }), [page, q, status]);
  const list = useApiList(listPurchases, apiParams);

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
        <Link to={`/app/purchases/${order.id}`} className="font-medium text-primary underline-offset-2 hover:underline">
          {order.number}
        </Link>
      ),
    },
    {
      key: 'supplier',
      header: 'Supplier',
      cell: (order) => (
        <div className="min-w-0">
          <p className="font-medium">{order.supplier?.name ?? '-'}</p>
          <p className="truncate text-xs text-muted-foreground">{order.supplier?.company}</p>
        </div>
      ),
    },
    { key: 'date', header: 'Created', className: 'text-muted-foreground', cell: (order) => formatDateTime(order.createdAt) },
    { key: 'status', header: 'Status', cell: (order) => <StatusBadge status={order.status} /> },
    { key: 'total', header: 'Total', align: 'right', className: 'tabular font-medium', cell: (order) => formatINR(order.total) },
  ];

  const newButton = (
    <Link to="/app/purchases/new" className={buttonStyles({})}>
      <Plus size={16} aria-hidden="true" />
      New purchase order
    </Link>
  );

  return (
    <>
      <PageHeader title="Purchase orders" description="Order stock from suppliers, then receive it into your inventory." actions={newButton} />

      <form role="search" aria-label="Filter purchase orders" onSubmit={(event) => event.preventDefault()} className="mb-6 grid gap-4 sm:grid-cols-[2fr_1fr]">
        <div>
          <label htmlFor="po-search" className="mb-1.5 block text-sm font-medium">
            Order number
          </label>
          <input
            id="po-search"
            type="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="For example PO-000012"
            autoComplete="off"
            className="h-11 w-full rounded-md border border-field-border bg-card px-3 text-sm placeholder:text-muted-foreground focus-visible:border-ring"
          />
        </div>
        <SelectField label="Status" value={status} onChange={(event) => setParam('status', event.target.value)}>
          <option value="">All orders</option>
          <option value="ordered">Ordered</option>
          <option value="received">Received</option>
          <option value="cancelled">Cancelled</option>
        </SelectField>
      </form>

      {!list.data && list.loading && <TableSkeleton rows={6} columns={5} />}

      {list.error && (
        <EmptyState icon={AlertCircle} title="Could not load purchase orders" description={list.error} action={<AppButton onClick={list.reload}>Try again</AppButton>} />
      )}

      {list.data && !list.error && items.length === 0 &&
        (hasFilters ? (
          <EmptyState
            icon={SearchX}
            title="No orders match"
            description="Try a different order number or status."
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
          <EmptyState
            icon={ClipboardList}
            title="No purchase orders yet"
            description="Create an order for a supplier. When the goods arrive, mark it received and your stock updates."
            action={newButton}
          />
        ))}

      {list.data && !list.error && items.length > 0 && (
        <div aria-busy={list.loading} className={cn('transition-opacity', list.loading && 'opacity-60')}>
          <DataTable caption="Purchase orders" columns={columns} rows={items} getRowKey={(order) => order.id} minWidth="40rem" />
          <Pagination pagination={list.data.pagination} onPageChange={(next) => setParam('page', next > 1 ? String(next) : '')} />
        </div>
      )}
    </>
  );
}
