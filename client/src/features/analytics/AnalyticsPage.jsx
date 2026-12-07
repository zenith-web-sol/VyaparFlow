import { useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { useApiList } from '@/hooks/useApiList';
import { cn, formatINR } from '@/lib/utils';
import { addDays, formatBucketLong, todayString, userTimeZone } from '@/lib/chartFormat';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import AppButton from '@/components/common/AppButton';
import DataTable from '@/components/common/DataTable';
import TextField from '@/components/common/TextField';
import { CardGridSkeleton } from '@/components/common/Skeletons';
import TrendChart from '@/components/charts/TrendChart';
import StatCard from './StatCard';
import { CustomerSplit, PaymentMix, WeekdayPattern } from './Breakdowns';
import { getAnalytics } from './analyticsApi';

const PRESETS = [
  { id: '7d', label: 'Last 7 days', days: 7 },
  { id: '30d', label: 'Last 30 days', days: 30 },
  { id: '90d', label: 'Last 90 days', days: 90 },
  { id: '12m', label: 'Last 12 months', days: 365 },
];

const SERIES = [
  { key: 'revenue', label: 'Sales (with tax)', color: 'var(--series-1)' },
  { key: 'profit', label: 'Profit', color: 'var(--series-2)' },
];

export default function AnalyticsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tz = useMemo(() => userTimeZone(), []);
  const today = todayString(tz);
  const range = searchParams.get('range') ?? '30d';
  const customFrom = searchParams.get('from') ?? '';
  const customTo = searchParams.get('to') ?? '';

  const setParams = useCallback((values) => setSearchParams(values, { replace: true }), [setSearchParams]);

  const apiParams = useMemo(() => {
    if (range === 'custom') {
      if (customFrom && customTo && customFrom <= customTo) return { from: customFrom, to: customTo, tz };
      return null;
    }
    const preset = PRESETS.find((item) => item.id === range) ?? PRESETS[1];
    return { from: addDays(today, -(preset.days - 1)), to: today, tz };
  }, [range, customFrom, customTo, today, tz]);

  const list = useApiList(
    useCallback((params, config) => (params ? getAnalytics(params, config) : Promise.resolve(null)), []),
    apiParams
  );
  const data = list.data;

  const badCustom = range === 'custom' && customFrom && customTo && customFrom > customTo;

  const productColumns = [
    { key: 'name', header: 'Product', cell: (p) => (<><p className="font-medium">{p.name}</p><p className="text-xs text-muted-foreground">{p.sku}</p></>) },
    { key: 'qty', header: 'Sold', align: 'right', className: 'tabular', cell: (p) => p.quantity },
    { key: 'revenue', header: 'Sales', align: 'right', className: 'tabular', cell: (p) => formatINR(p.revenue) },
    { key: 'profit', header: 'Profit', align: 'right', className: 'tabular font-medium', cell: (p) => formatINR(p.profit) },
  ];
  const customerColumns = [
    { key: 'name', header: 'Customer', cell: (c) => <Link to={`/app/customers/${c.id}`} className="font-medium text-primary hover:underline">{c.name}</Link> },
    { key: 'orders', header: 'Orders', align: 'right', className: 'tabular', cell: (c) => c.orders },
    { key: 'total', header: 'Total bought', align: 'right', className: 'tabular font-medium', cell: (c) => formatINR(c.total) },
  ];

  return (
    <>
      <PageHeader title="Analytics" description="How much you sold, what you earned on it, and what is selling best." />

      <div className="mb-6">
        <div role="group" aria-label="Time period" className="flex flex-wrap gap-2">
          {[...PRESETS, { id: 'custom', label: 'Custom dates' }].map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={range === option.id}
              onClick={() => setParams(option.id === 'custom' ? { range: 'custom', from: customFrom || addDays(today, -29), to: customTo || today } : { range: option.id })}
              className={cn('min-h-11 rounded-md border px-4 text-sm font-medium', range === option.id ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-muted')}
            >
              {option.label}
            </button>
          ))}
        </div>
        {range === 'custom' && (
          <div className="mt-4 grid max-w-md gap-4 sm:grid-cols-2">
            <TextField label="From" type="date" value={customFrom} max={today} onChange={(event) => setParams({ range: 'custom', from: event.target.value, to: customTo })} />
            <TextField label="To" type="date" value={customTo} max={today} onChange={(event) => setParams({ range: 'custom', from: customFrom, to: event.target.value })} />
          </div>
        )}
        {badCustom && <p role="alert" className="mt-2 text-sm text-danger">The start date must not be after the end date.</p>}
        {data && <p className="mt-3 text-sm text-muted-foreground">Showing {formatBucketLong(data.range.from)} to {formatBucketLong(data.range.to)}. Cancelled orders are not counted.</p>}
      </div>

      {!data && list.loading && <CardGridSkeleton count={4} />}
      {list.error && <EmptyState icon={AlertCircle} title="Could not load analytics" description={list.error} action={<AppButton onClick={list.reload}>Try again</AppButton>} />}

      {data && (
        <div aria-busy={list.loading} className={cn('space-y-8 transition-opacity', list.loading && 'opacity-60')}>
          <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Sales (with tax)" value={formatINR(data.summary.revenue)} hint={`${data.summary.orders} ${data.summary.orders === 1 ? 'order' : 'orders'}`} />
            <StatCard label="Profit" value={formatINR(data.summary.profit)} hint={`${data.summary.marginPercent}% of sales before tax`} />
            <StatCard label="Average order" value={formatINR(data.summary.averageOrder)} hint="Tax included" />
            <StatCard label="Tax collected" value={formatINR(data.summary.taxCollected)} hint="Included in sales" />
            <StatCard label="Paid at the counter" value={formatINR(data.summary.paidAtCounter)} hint="Received when the order was made" />
            <StatCard label="Sold on credit" value={formatINR(data.summary.soldOnCredit)} hint="Added to customer balances" />
            <StatCard label="Stock value" value={formatINR(data.inventory.costValue)} hint={`${formatINR(data.inventory.retailValue)} at selling prices (now)`} />
            <StatCard label="Cancelled orders" value={String(data.summary.cancelledOrders)} hint={`${data.inventory.lowStock} low on stock, ${data.inventory.outOfStock} out of stock now`} />
          </section>

          <TrendChart
            title={data.range.bucket === 'month' ? 'Sales and profit by month' : 'Sales and profit by day'}
            data={data.series}
            series={SERIES}
            type="line"
          />

          <CustomerSplit data={data.customerTypes} />

          <div className="grid gap-6 xl:grid-cols-2">
            <PaymentMix payments={data.payments} soldOnCredit={data.summary.soldOnCredit} />
            <WeekdayPattern weekdays={data.weekdays} />
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <section aria-labelledby="tp-heading">
              <h2 id="tp-heading" className="mb-3 font-heading text-lg font-bold">Best-selling products</h2>
              {data.topProducts.length === 0 ? (
                <p className="rounded-xl border bg-card px-5 py-6 text-sm text-muted-foreground">No sales in this period.</p>
              ) : (
                <DataTable caption="Best-selling products by sales before tax" columns={productColumns} rows={data.topProducts} getRowKey={(p) => p.id} minWidth="26rem" />
              )}
            </section>
            <section aria-labelledby="tc-heading">
              <h2 id="tc-heading" className="mb-3 font-heading text-lg font-bold">Top customers</h2>
              {data.topCustomers.length === 0 ? (
                <p className="rounded-xl border bg-card px-5 py-6 text-sm text-muted-foreground">No customer sales in this period. Walk-in sales are not listed.</p>
              ) : (
                <DataTable caption="Top customers by amount bought" columns={customerColumns} rows={data.topCustomers} getRowKey={(c) => c.id} minWidth="22rem" />
              )}
            </section>
          </div>
        </div>
      )}
    </>
  );
}
