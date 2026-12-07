import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, History, SearchX } from 'lucide-react';
import { useApiList } from '@/hooks/useApiList';
import { formatDateTime } from '@/lib/utils';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import AppButton from '@/components/common/AppButton';
import DataTable from '@/components/common/DataTable';
import Pagination from '@/components/common/Pagination';
import SelectField from '@/components/common/SelectField';
import TextField from '@/components/common/TextField';
import { TableSkeleton } from '@/components/common/Skeletons';
import { listTeam } from '@/features/team/teamApi';
import { listActivity } from './activityApi';

const GROUPS = [
  ['product', 'Products'], ['stock', 'Stock'], ['category', 'Categories'], ['customer', 'Customers'],
  ['supplier', 'Suppliers'], ['purchase', 'Purchases'], ['order', 'Orders'], ['business', 'Settings'], ['team', 'Team'],
];
const LINKS = { customer: 'customers', supplier: 'suppliers', order: 'orders', purchase: 'purchases' };

export default function ActivityPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const group = searchParams.get('group') ?? '';
  const actor = searchParams.get('actor') ?? '';
  const from = searchParams.get('from') ?? '';
  const to = searchParams.get('to') ?? '';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const hasFilters = Boolean(group || actor || from || to);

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

  const team = useApiList(listTeam, {});
  const list = useApiList(listActivity, {
    page, limit: 25, group: group || undefined, actor: actor || undefined, from: from || undefined, to: to || undefined,
  });

  const columns = [
    { key: 'when', header: 'When', cell: (row) => <span className="whitespace-nowrap">{formatDateTime(row.createdAt)}</span> },
    {
      key: 'who',
      header: 'Who',
      cell: (row) => (
        <span>
          {row.actorName} <span className="text-xs text-muted-foreground">({row.actorRole === 'owner' ? 'Owner' : 'Staff'})</span>
        </span>
      ),
    },
    {
      key: 'what',
      header: 'What happened',
      cell: (row) => {
        const section = LINKS[row.entityType];
        return section && row.entityId ? (
          <Link to={`/app/${section}/${row.entityId}`} className="underline underline-offset-2 hover:text-primary">
            {row.summary}
          </Link>
        ) : (
          row.summary
        );
      },
    },
  ];

  return (
    <>
      <PageHeader title="Activity log" description="Who changed what, and when. Entries cannot be edited or deleted." />

      <form role="search" aria-label="Filter activity" onSubmit={(e) => e.preventDefault()} className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SelectField label="Area" value={group} onChange={(e) => setParam('group', e.target.value)}>
          <option value="">Everything</option>
          {GROUPS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </SelectField>
        <SelectField label="Person" value={actor} onChange={(e) => setParam('actor', e.target.value)}>
          <option value="">Everyone</option>
          {team.data?.items.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </SelectField>
        <TextField label="From" type="date" value={from} max={to || undefined} onChange={(e) => setParam('from', e.target.value)} />
        <TextField label="To" type="date" value={to} min={from || undefined} onChange={(e) => setParam('to', e.target.value)} />
      </form>

      {!list.data && list.loading && <TableSkeleton rows={6} columns={3} />}
      {list.error && <EmptyState icon={AlertCircle} title="Could not load the activity log" description={list.error} action={<AppButton onClick={list.reload}>Try again</AppButton>} />}

      {list.data && !list.error && list.data.items.length === 0 &&
        (hasFilters ? (
          <EmptyState icon={SearchX} title="Nothing matches" description="Try removing a filter." action={<AppButton variant="secondary" onClick={() => setSearchParams({}, { replace: true })}>Clear filters</AppButton>} />
        ) : (
          <EmptyState icon={History} title="No activity yet" description="Changes such as new products, orders and payments will be listed here." />
        ))}

      {list.data && !list.error && list.data.items.length > 0 && (
        <div aria-busy={list.loading} className={list.loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          <DataTable caption="Activity log" columns={columns} rows={list.data.items} getRowKey={(row) => row.id} minWidth="40rem" />
          <Pagination pagination={list.data.pagination} onPageChange={(next) => setParam('page', next > 1 ? String(next) : '')} />
        </div>
      )}
    </>
  );
}
