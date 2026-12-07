import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, Archive, ArchiveRestore, Pencil, Plus, SearchX, Users } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useApiList } from '@/hooks/useApiList';
import { toast } from '@/store/toastStore';
import { ROLES } from '@/lib/roles';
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
import { listCustomers, archiveCustomer, restoreCustomer } from './customersApi';
import CustomerFormDialog from './CustomerFormDialog';
import BalanceText from './BalanceText';

const PAGE_SIZE = 20;

export default function CustomersPage() {
  const isOwner = useAuthStore((state) => state.user?.role) === ROLES.OWNER;
  const [searchParams, setSearchParams] = useSearchParams();

  // Filters live in the address bar (same approach as Products).
  const q = searchParams.get('q') ?? '';
  const status = searchParams.get('status') ?? 'active';
  const balance = searchParams.get('balance') ?? ''; // '' | 'owing' | 'clear'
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
      limit: PAGE_SIZE,
      search: q || undefined,
      status,
      hasBalance: balance === 'owing' ? 'true' : balance === 'clear' ? 'false' : undefined,
      sort,
    }),
    [page, q, status, balance, sort]
  );
  const list = useApiList(listCustomers, apiParams);

  // If the last customer on the last page goes away, step back a page.
  const pages = list.data?.pagination.pages ?? 1;
  useEffect(() => {
    if (list.data && !list.loading && page > pages) setParam('page', pages > 1 ? String(pages) : '');
  }, [list.data, list.loading, page, pages, setParam]);

  const [formState, setFormState] = useState({ open: false, customer: null });
  const [archiving, setArchiving] = useState(null);

  const handleSaved = (customer, { isEdit }) => {
    toast.success(isEdit ? 'Customer updated' : 'Customer added');
    setFormState({ open: false, customer: null });
    list.reload();
  };

  const confirmArchive = async () => {
    try {
      await archiveCustomer(archiving.id);
      toast.success('Customer archived');
      list.reload();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
    setArchiving(null);
  };

  const handleRestore = async (customer) => {
    try {
      await restoreCustomer(customer.id);
      toast.success('Customer restored');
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
      key: 'customer',
      header: 'Customer',
      cell: (customer) => (
        <div className="min-w-0">
          <Link
            to={`/app/customers/${customer.id}`}
            className="font-medium text-primary underline-offset-2 hover:underline"
          >
            {customer.name}
          </Link>
          <p className="truncate text-xs text-muted-foreground">
            {customer.company}
            {!customer.isActive && (
              <span className="ms-2 rounded-full bg-muted px-2 py-0.5 font-semibold text-foreground">Archived</span>
            )}
          </p>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      className: 'text-muted-foreground',
      cell: (customer) => (
        <>
          <p>{customer.phone || '-'}</p>
          <p className="truncate text-xs">{customer.email}</p>
        </>
      ),
    },
    {
      key: 'limit',
      header: 'Credit limit',
      align: 'right',
      className: 'tabular text-muted-foreground',
      cell: (customer) => (customer.creditLimit == null ? 'No limit' : formatINR(customer.creditLimit)),
    },
    { key: 'balance', header: 'Balance', align: 'right', cell: (customer) => <BalanceText customer={customer} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (customer) => (
        <div className="flex justify-end gap-1">
          <RowButton icon={Pencil} label="Edit" name={customer.name} onClick={() => setFormState({ open: true, customer })} />
          {isOwner &&
            (customer.isActive ? (
              <RowButton icon={Archive} label="Archive" name={customer.name} onClick={() => setArchiving(customer)} />
            ) : (
              <RowButton icon={ArchiveRestore} label="Restore" name={customer.name} onClick={() => handleRestore(customer)} />
            ))}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Customers"
        description="Who you sell to, and what they owe you."
        actions={
          <AppButton onClick={() => setFormState({ open: true, customer: null })}>
            <Plus size={16} aria-hidden="true" />
            Add customer
          </AppButton>
        }
      />

      {summary && (
        <p className="mb-6 rounded-xl border bg-card px-5 py-4 shadow-card">
          <span className="block text-sm text-muted-foreground">Total owed to you</span>
          <span className="tabular font-heading text-2xl font-extrabold">{formatINR(summary.totalOutstanding)}</span>
          <span className="ms-2 text-sm text-muted-foreground">
            from {summary.customersOwing} {summary.customersOwing === 1 ? 'customer' : 'customers'}
          </span>
        </p>
      )}

      <form
        role="search"
        aria-label="Filter customers"
        onSubmit={(event) => event.preventDefault()}
        className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]"
      >
        <div>
          <label htmlFor="customer-search" className="mb-1.5 block text-sm font-medium">
            Search
          </label>
          <input
            id="customer-search"
            type="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Name, shop, phone or email"
            autoComplete="off"
            className="h-11 w-full rounded-md border border-field-border bg-card px-3 text-sm placeholder:text-muted-foreground focus-visible:border-ring"
          />
        </div>
        <SelectField label="Balance" value={balance} onChange={(event) => setParam('balance', event.target.value)}>
          <option value="">All customers</option>
          <option value="owing">Owing money</option>
          <option value="clear">No dues</option>
        </SelectField>
        <SelectField label="Show" value={status} onChange={(event) => setParam('status', event.target.value === 'active' ? '' : event.target.value)}>
          <option value="active">Active customers</option>
          <option value="archived">Archived customers</option>
          <option value="all">All customers</option>
        </SelectField>
        <SelectField label="Sort by" value={sort} onChange={(event) => setParam('sort', event.target.value === 'name' ? '' : event.target.value)}>
          <option value="name">Name (A to Z)</option>
          <option value="newest">Newest first</option>
          <option value="balance_desc">Highest balance first</option>
        </SelectField>
      </form>

      {!list.data && list.loading && <TableSkeleton rows={6} columns={5} />}

      {list.error && (
        <EmptyState
          icon={AlertCircle}
          title="Could not load customers"
          description={list.error}
          action={<AppButton onClick={list.reload}>Try again</AppButton>}
        />
      )}

      {list.data && !list.error && items.length === 0 &&
        (hasFilters ? (
          <EmptyState
            icon={SearchX}
            title="No customers match"
            description="Try a different search or remove some filters."
            action={<AppButton variant="secondary" onClick={clearFilters}>Clear filters</AppButton>}
          />
        ) : (
          <EmptyState
            icon={Users}
            title="No customers yet"
            description="Add the people and shops you sell to, so orders can be recorded against them."
            action={
              <AppButton onClick={() => setFormState({ open: true, customer: null })}>
                <Plus size={16} aria-hidden="true" />
                Add your first customer
              </AppButton>
            }
          />
        ))}

      {list.data && !list.error && items.length > 0 && (
        <div aria-busy={list.loading} className={cn('transition-opacity', list.loading && 'opacity-60')}>
          <DataTable
            caption="Customers, with balance and credit limit"
            columns={columns}
            rows={items}
            getRowKey={(customer) => customer.id}
            minWidth="46rem"
            rowClassName={(customer) => (customer.isActive ? undefined : 'bg-muted/30')}
          />
          <Pagination pagination={list.data.pagination} onPageChange={(next) => setParam('page', next > 1 ? String(next) : '')} />
        </div>
      )}

      {formState.open && (
        <CustomerFormDialog
          customer={formState.customer}
          onClose={() => setFormState({ open: false, customer: null })}
          onSaved={handleSaved}
        />
      )}

      {archiving && (
        <ConfirmDialog
          title={`Archive ${archiving.name}?`}
          description="They disappear from your customer list and from new orders. Past orders keep them, and you can restore them any time."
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
