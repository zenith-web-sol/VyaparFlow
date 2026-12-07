import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, Archive, ArchiveRestore, Pencil, Plus, SearchX, Truck } from 'lucide-react';
import { useApiList } from '@/hooks/useApiList';
import { toast } from '@/store/toastStore';
import { cn, formatINR } from '@/lib/utils';
import { getErrorMessage } from '@/lib/api';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import AppButton from '@/components/common/AppButton';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import DataTable from '@/components/common/DataTable';
import Pagination from '@/components/common/Pagination';
import SelectField from '@/components/common/SelectField';
import { TableSkeleton } from '@/components/common/Skeletons';
import { listSuppliers, archiveSupplier, restoreSupplier } from './suppliersApi';
import SupplierFormDialog from './SupplierFormDialog';

export default function SuppliersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') ?? '';
  const status = searchParams.get('status') ?? 'active';
  const balance = searchParams.get('balance') ?? '';
  const sort = searchParams.get('sort') ?? 'name';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const hasFilters = Boolean(q || balance || status !== 'active');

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
    () => ({
      page,
      limit: 20,
      search: q || undefined,
      status,
      hasBalance: balance === 'owed' ? 'true' : balance === 'clear' ? 'false' : undefined,
      sort,
    }),
    [page, q, status, balance, sort]
  );
  const list = useApiList(listSuppliers, apiParams);

  const pages = list.data?.pagination.pages ?? 1;
  useEffect(() => {
    if (list.data && !list.loading && page > pages) setParam('page', pages > 1 ? String(pages) : '');
  }, [list.data, list.loading, page, pages, setParam]);

  const [formState, setFormState] = useState({ open: false, supplier: null });
  const [archiving, setArchiving] = useState(null);

  const confirmArchive = async () => {
    try {
      await archiveSupplier(archiving.id);
      toast.success('Supplier archived');
      list.reload();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
    setArchiving(null);
  };

  const handleRestore = async (supplier) => {
    try {
      await restoreSupplier(supplier.id);
      toast.success('Supplier restored');
      list.reload();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const clearFilters = () => {
    setSearchText('');
    setSearchParams({}, { replace: true });
  };

  const items = list.data?.items ?? [];
  const summary = list.data?.summary;

  const columns = [
    {
      key: 'supplier',
      header: 'Supplier',
      cell: (supplier) => (
        <div className="min-w-0">
          <Link to={`/app/suppliers/${supplier.id}`} className="font-medium text-primary underline-offset-2 hover:underline">
            {supplier.name}
          </Link>
          <p className="truncate text-xs text-muted-foreground">
            {supplier.company}
            {!supplier.isActive && <span className="ms-2 rounded-full bg-muted px-2 py-0.5 font-semibold text-foreground">Archived</span>}
          </p>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      className: 'text-muted-foreground',
      cell: (supplier) => (
        <>
          <p>{supplier.phone || '-'}</p>
          <p className="truncate text-xs">{supplier.email}</p>
        </>
      ),
    },
    {
      key: 'balance',
      header: 'You owe',
      align: 'right',
      className: 'tabular',
      cell: (supplier) =>
        supplier.balance > 0 ? <span className="font-semibold">{formatINR(supplier.balance)}</span> : <span className="text-muted-foreground">Nothing</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (supplier) => (
        <div className="flex justify-end gap-1">
          <RowButton icon={Pencil} label="Edit" name={supplier.name} onClick={() => setFormState({ open: true, supplier })} />
          {supplier.isActive ? (
            <RowButton icon={Archive} label="Archive" name={supplier.name} onClick={() => setArchiving(supplier)} />
          ) : (
            <RowButton icon={ArchiveRestore} label="Restore" name={supplier.name} onClick={() => handleRestore(supplier)} />
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Suppliers"
        description="Who you buy from, and what you owe them."
        actions={
          <AppButton onClick={() => setFormState({ open: true, supplier: null })}>
            <Plus size={16} aria-hidden="true" />
            Add supplier
          </AppButton>
        }
      />

      {summary && (
        <p className="mb-6 rounded-xl border bg-card px-5 py-4 shadow-card">
          <span className="block text-sm text-muted-foreground">Total you owe suppliers</span>
          <span className="tabular font-heading text-2xl font-extrabold">{formatINR(summary.totalPayable)}</span>
          <span className="ms-2 text-sm text-muted-foreground">
            to {summary.suppliersOwed} {summary.suppliersOwed === 1 ? 'supplier' : 'suppliers'}
          </span>
        </p>
      )}

      <form
        role="search"
        aria-label="Filter suppliers"
        onSubmit={(event) => event.preventDefault()}
        className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]"
      >
        <div>
          <label htmlFor="supplier-search" className="mb-1.5 block text-sm font-medium">
            Search
          </label>
          <input
            id="supplier-search"
            type="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Name, company, phone or email"
            autoComplete="off"
            className="h-11 w-full rounded-md border border-field-border bg-card px-3 text-sm placeholder:text-muted-foreground focus-visible:border-ring"
          />
        </div>
        <SelectField label="Balance" value={balance} onChange={(event) => setParam('balance', event.target.value)}>
          <option value="">All suppliers</option>
          <option value="owed">You owe money</option>
          <option value="clear">Nothing owed</option>
        </SelectField>
        <SelectField label="Show" value={status} onChange={(event) => setParam('status', event.target.value === 'active' ? '' : event.target.value)}>
          <option value="active">Active suppliers</option>
          <option value="archived">Archived suppliers</option>
          <option value="all">All suppliers</option>
        </SelectField>
        <SelectField label="Sort by" value={sort} onChange={(event) => setParam('sort', event.target.value === 'name' ? '' : event.target.value)}>
          <option value="name">Name (A to Z)</option>
          <option value="newest">Newest first</option>
          <option value="balance_desc">Highest balance first</option>
        </SelectField>
      </form>

      {!list.data && list.loading && <TableSkeleton rows={6} columns={4} />}

      {list.error && (
        <EmptyState
          icon={AlertCircle}
          title="Could not load suppliers"
          description={list.error}
          action={<AppButton onClick={list.reload}>Try again</AppButton>}
        />
      )}

      {list.data && !list.error && items.length === 0 &&
        (hasFilters ? (
          <EmptyState
            icon={SearchX}
            title="No suppliers match"
            description="Try a different search or remove some filters."
            action={<AppButton variant="secondary" onClick={clearFilters}>Clear filters</AppButton>}
          />
        ) : (
          <EmptyState
            icon={Truck}
            title="No suppliers yet"
            description="Add the people and firms you buy stock from, so purchase orders can be recorded against them."
            action={
              <AppButton onClick={() => setFormState({ open: true, supplier: null })}>
                <Plus size={16} aria-hidden="true" />
                Add your first supplier
              </AppButton>
            }
          />
        ))}

      {list.data && !list.error && items.length > 0 && (
        <div aria-busy={list.loading} className={cn('transition-opacity', list.loading && 'opacity-60')}>
          <DataTable
            caption="Suppliers, with what you owe each"
            columns={columns}
            rows={items}
            getRowKey={(supplier) => supplier.id}
            minWidth="40rem"
            rowClassName={(supplier) => (supplier.isActive ? undefined : 'bg-muted/30')}
          />
          <Pagination pagination={list.data.pagination} onPageChange={(next) => setParam('page', next > 1 ? String(next) : '')} />
        </div>
      )}

      {formState.open && (
        <SupplierFormDialog
          supplier={formState.supplier}
          onClose={() => setFormState({ open: false, supplier: null })}
          onSaved={(supplier, { isEdit }) => {
            toast.success(isEdit ? 'Supplier updated' : 'Supplier added');
            setFormState({ open: false, supplier: null });
            list.reload();
          }}
        />
      )}

      {archiving && (
        <ConfirmDialog
          title={`Archive ${archiving.name}?`}
          description="They disappear from your supplier list and from new purchase orders. Past orders keep them, and you can restore them any time."
          confirmLabel="Archive"
          onConfirm={confirmArchive}
          onClose={() => setArchiving(null)}
        />
      )}
    </>
  );
}

function RowButton({ icon: Icon, label, name, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label} ${name}`}
      className="inline-flex h-11 items-center gap-1.5 rounded-md px-3 text-sm font-medium hover:bg-muted"
    >
      <Icon size={16} aria-hidden="true" />
      {label}
    </button>
  );
}
