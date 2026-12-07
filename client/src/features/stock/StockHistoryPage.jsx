import { useSearchParams } from 'react-router-dom';
import { AlertCircle, History, SearchX } from 'lucide-react';
import { useApiList } from '@/hooks/useApiList';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import AppButton from '@/components/common/AppButton';
import Pagination from '@/components/common/Pagination';
import SelectField from '@/components/common/SelectField';
import { TableSkeleton } from '@/components/common/Skeletons';
import { listMovements } from './stockApi';
import MovementsTable from './MovementsTable';

// The stock ledger for the whole business.
export default function StockHistoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const direction = searchParams.get('direction') ?? '';
  const type = searchParams.get('type') ?? '';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const hasFilters = Boolean(direction || type);

  const setParam = (key, value) =>
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (value) next.set(key, value);
        else next.delete(key);
        if (key !== 'page') next.delete('page');
        return next;
      },
      { replace: true }
    );

  const list = useApiList(listMovements, {
    page,
    limit: 20,
    direction: direction || undefined,
    type: type || undefined,
  });

  return (
    <>
      <PageHeader title="Stock history" description="Every increase and decrease of stock, with who did it and why." />

      <form
        role="search"
        aria-label="Filter stock history"
        onSubmit={(event) => event.preventDefault()}
        className="mb-6 grid gap-4 sm:max-w-xl sm:grid-cols-2"
      >
        <SelectField label="Direction" value={direction} onChange={(event) => setParam('direction', event.target.value)}>
          <option value="">Stock in and out</option>
          <option value="in">Stock in only</option>
          <option value="out">Stock out only</option>
        </SelectField>
        <SelectField label="Kind" value={type} onChange={(event) => setParam('type', event.target.value)}>
          <option value="">All changes</option>
          <option value="opening">Opening stock</option>
          <option value="adjustment">Adjustments</option>
          <option value="purchase">Purchases</option>
          <option value="sale">Sales</option>
          <option value="sale_cancel">Cancelled sales</option>
        </SelectField>
      </form>

      {!list.data && list.loading && <TableSkeleton rows={6} columns={6} />}

      {list.error && (
        <EmptyState
          icon={AlertCircle}
          title="Could not load stock history"
          description={list.error}
          action={<AppButton onClick={list.reload}>Try again</AppButton>}
        />
      )}

      {list.data && !list.error && list.data.items.length === 0 &&
        (hasFilters ? (
          <EmptyState
            icon={SearchX}
            title="Nothing matches"
            description="Try removing a filter."
            action={<AppButton variant="secondary" onClick={() => setSearchParams({}, { replace: true })}>Clear filters</AppButton>}
          />
        ) : (
          <EmptyState
            icon={History}
            title="No stock changes yet"
            description="Add a product with opening stock, or adjust the stock of a product, and it will appear here."
          />
        ))}

      {list.data && !list.error && list.data.items.length > 0 && (
        <div aria-busy={list.loading} className={list.loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          <MovementsTable rows={list.data.items} showProduct />
          <Pagination pagination={list.data.pagination} onPageChange={(next) => setParam('page', next > 1 ? String(next) : '')} />
        </div>
      )}
    </>
  );
}
