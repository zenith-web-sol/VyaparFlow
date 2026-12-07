import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ChevronRight, Package, ShoppingCart, Truck, Users } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useApiList } from '@/hooks/useApiList';
import { ROLES } from '@/lib/roles';
import { formatDateTime, formatINR } from '@/lib/utils';
import { userTimeZone } from '@/lib/chartFormat';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import AppButton, { buttonStyles } from '@/components/common/AppButton';
import { CardGridSkeleton, PageSkeleton } from '@/components/common/Skeletons';
import TrendChart from '@/components/charts/TrendChart';
import StatCard from '@/features/analytics/StatCard';
import { getDashboard } from '@/features/analytics/analyticsApi';
import OrderStatusBadge from '@/features/orders/OrderStatusBadge';
import { t, tPlural } from '@/lib/i18n';

const STEPS = [
  { label: 'Add your products', text: 'Prices, stock levels and a minimum stock for alerts.', to: '/app/products', icon: Package },
  { label: 'Add your customers', text: 'Contact details and any credit limit.', to: '/app/customers', icon: Users },
  { label: 'Add your suppliers', text: 'Who you buy from, so restocking is recorded.', to: '/app/suppliers', icon: Truck, ownerOnly: true },
  { label: 'Create your first order', text: 'Stock and totals update automatically.', to: '/app/orders/new', icon: ShoppingCart },
];


export default function DashboardPage() {
  const user = useAuthStore((state) => state.user);
  const business = useAuthStore((state) => state.business);
  const isOwner = user?.role === ROLES.OWNER;
  const params = useMemo(() => ({ tz: userTimeZone() }), []);
  const { data, loading, error, reload } = useApiList(getDashboard, params);

  const salesSeries = [{ key: 'revenue', label: t('Sales'), color: 'var(--series-1)' }];
  const header = <PageHeader title={t('Welcome, {{name}}', { name: user?.name })} description={t('Here is how {{business}} is doing.', { business: business?.name })} />;

  if (!data && loading) {
    return (
      <>
        {header}
        <CardGridSkeleton count={4} />
      </>
    );
  }
  if (error && !data) {
    return (
      <>
        {header}
        <EmptyState icon={AlertCircle} title={t('Could not load your dashboard')} description={error} action={<AppButton onClick={reload}>{t('Try again')}</AppButton>} />
      </>
    );
  }
  if (!data) return <PageSkeleton />;

  const steps = STEPS.filter((step) => !step.ownerOnly || isOwner);

  return (
    <>
      {header}

      {!data.hasProducts && (
        <section aria-labelledby="setup-heading" className="mb-8 max-w-2xl rounded-xl border bg-card shadow-card">
          <h2 id="setup-heading" className="border-b px-5 py-4 font-heading text-lg font-bold">
            {t('Set up your workspace')}
          </h2>
          <ul className="divide-y">
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <li key={step.to}>
                  <Link to={step.to} className="flex min-h-16 items-center gap-4 px-5 py-3 transition-colors hover:bg-muted">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                      <Icon size={18} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{t(step.label)}</span>
                      <span className="block text-sm text-muted-foreground">{t(step.text)}</span>
                    </span>
                    <ChevronRight size={18} className="shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-label={t('Key figures')} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t('Sales today')} value={formatINR(data.today.revenue)} hint={tPlural({ one: '{{count}} order, tax included', other: '{{count}} orders, tax included' }, data.today.orders)} />
        <StatCard label={t('Sales this month')} value={formatINR(data.month.revenue)} hint={tPlural({ one: '{{count}} order', other: '{{count}} orders' }, data.month.orders)} />
        <StatCard label={t('Customers owe you')} value={formatINR(data.receivable.total)} hint={tPlural({ one: '{{count}} customer', other: '{{count}} customers' }, data.receivable.customers)} />
        <StatCard label={t('Low on stock')} value={String(data.lowStock.count)} hint={tPlural({ one: '{{count}} product needs restocking', other: '{{count}} products need restocking' }, data.lowStock.count)} />
        {isOwner && (
          <>
            <StatCard label={t('Profit today')} value={formatINR(data.today.profit)} hint={t('Sales minus cost, before tax')} />
            <StatCard label={t('Profit this month')} value={formatINR(data.month.profit)} hint={t('Sales minus cost, before tax')} />
            <StatCard label={t('You owe suppliers')} value={formatINR(data.payable.total)} hint={tPlural({ one: '{{count}} supplier', other: '{{count}} suppliers' }, data.payable.suppliers)} />
            <StatCard label={t('Stock value')} value={formatINR(data.inventoryValue.cost)} hint={t('{{amount}} at selling prices', { amount: formatINR(data.inventoryValue.retail) })} />
          </>
        )}
      </section>

      <div className="mt-8">
        <TrendChart title={t('Sales, last 7 days')} data={data.trend} series={salesSeries} type="bar" height={240} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="low-heading" className="rounded-xl border bg-card shadow-card">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <h2 id="low-heading" className="font-heading text-lg font-bold">{t('Low stock')}</h2>
            <Link to="/app/products?low=1" className="text-sm font-medium text-primary hover:underline">{t('See all')}</Link>
          </div>
          {data.lowStock.items.length === 0 ? (
            <p className="px-5 py-6 text-sm text-muted-foreground">{t('Nothing is running low.')}</p>
          ) : (
            <ul className="divide-y">
              {data.lowStock.items.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{item.name}</span>
                    <span className="block text-xs text-muted-foreground">{item.sku}</span>
                  </span>
                  <span className="tabular shrink-0 font-semibold">
                    {item.stock === 0 ? t('Out of stock') : t('{{count}} {{unit}} left', { count: item.stock, unit: item.unit })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="recent-heading" className="rounded-xl border bg-card shadow-card">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <h2 id="recent-heading" className="font-heading text-lg font-bold">{t('Recent orders')}</h2>
            <Link to="/app/orders" className="text-sm font-medium text-primary hover:underline">{t('See all')}</Link>
          </div>
          {data.recentOrders.length === 0 ? (
            <div className="px-5 py-6 text-sm text-muted-foreground">
              <p>{t('No orders yet.')}</p>
              <Link to="/app/orders/new" className={`${buttonStyles({ variant: 'secondary' })} mt-3`}>{t('New order')}</Link>
            </div>
          ) : (
            <ul className="divide-y">
              {data.recentOrders.map((order) => (
                <li key={order.id}>
                  <Link to={`/app/orders/${order.id}`} className="flex items-center justify-between gap-3 px-5 py-3 text-sm hover:bg-muted">
                    <span className="min-w-0">
                      <span className="block font-medium">{order.number}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {order.customer?.name ?? t('Walk-in customer')} · {formatDateTime(order.createdAt)}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className="tabular font-semibold">{formatINR(order.total)}</span>
                      {order.status !== 'completed' && <OrderStatusBadge status={order.status} />}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
