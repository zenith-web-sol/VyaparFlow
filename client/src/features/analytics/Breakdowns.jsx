import { cn, formatINR } from '@/lib/utils';
import { METHOD_LABELS } from '@/features/suppliers/RecordPaymentDialog';

// Small, text-first charts: every bar has its numbers written next to it, so
// nothing depends on colour or on being able to see the bar.

function Figure({ label, value, hint }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-end">
        <span className="tabular font-semibold">{value}</span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </dd>
    </div>
  );
}

function SegmentCard({ title, swatch, description, children }) {
  return (
    <section className="rounded-xl border bg-card p-5 shadow-card">
      <h3 className="flex items-center gap-2 font-heading text-base font-bold">
        <span aria-hidden="true" className="h-3 w-3 rounded-sm" style={{ background: swatch }} />
        {title}
      </h3>
      <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      <dl className="mt-3 divide-y">{children}</dl>
    </section>
  );
}

export function CustomerSplit({ data }) {
  const { walkIn, registered } = data;
  const nothing = walkIn.orders + registered.orders === 0;
  const visits = (n) => `${n} ${n === 1 ? 'visit' : 'visits'}`;

  return (
    <section aria-labelledby="split-heading">
      <h2 id="split-heading" className="mb-1 font-heading text-lg font-bold">Walk-in and regular customers</h2>
      <p className="mb-4 text-sm text-muted-foreground">Walk-in sales have no customer record, so each walk-in sale counts as one visit.</p>

      {nothing ? (
        <p className="rounded-xl border bg-card px-5 py-6 text-sm text-muted-foreground">No sales in this period.</p>
      ) : (
        <>
          <div className="mb-5 rounded-xl border bg-card p-5 shadow-card">
            <p className="mb-3 text-sm font-medium">Share of sales (with tax)</p>
            <div aria-hidden="true" className="flex h-4 gap-0.5 overflow-hidden rounded-full bg-muted">
              <div style={{ width: `${registered.sharePercent}%`, background: 'var(--series-1)' }} />
              <div style={{ width: `${walkIn.sharePercent}%`, background: 'var(--series-2)' }} />
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-sm">
              <li className="flex items-center gap-2"><span aria-hidden="true" className="h-3 w-3 rounded-sm" style={{ background: 'var(--series-1)' }} />Regular customers <strong className="tabular">{registered.sharePercent}%</strong> ({formatINR(registered.revenue)})</li>
              <li className="flex items-center gap-2"><span aria-hidden="true" className="h-3 w-3 rounded-sm" style={{ background: 'var(--series-2)' }} />Walk-in <strong className="tabular">{walkIn.sharePercent}%</strong> ({formatINR(walkIn.revenue)})</li>
            </ul>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <SegmentCard title="Regular customers" swatch="var(--series-1)" description="Sales to customers saved in your customer list.">
              <Figure label="Sales" value={formatINR(registered.revenue)} hint={`${registered.orders} ${registered.orders === 1 ? 'order' : 'orders'}`} />
              <Figure label="Profit" value={formatINR(registered.profit)} hint={`${registered.marginPercent}% of sales before tax`} />
              <Figure label="Average order" value={formatINR(registered.averageOrder)} />
              <Figure label="Customers who bought" value={String(registered.customers)} hint={`${registered.repeatCustomers} bought more than once`} />
              <Figure label="Left on credit" value={formatINR(registered.onCredit)} hint="Not paid when the order was made" />
            </SegmentCard>
            <SegmentCard title="Walk-in customers" swatch="var(--series-2)" description="Sales made without choosing a customer. These are always paid in full.">
              <Figure label="Sales" value={formatINR(walkIn.revenue)} hint={visits(walkIn.orders)} />
              <Figure label="Profit" value={formatINR(walkIn.profit)} hint={`${walkIn.marginPercent}% of sales before tax`} />
              <Figure label="Average sale" value={formatINR(walkIn.averageOrder)} />
              <Figure label="Walk-in visits" value={String(walkIn.orders)} />
            </SegmentCard>
          </div>
        </>
      )}
    </section>
  );
}

// One row per item: name, a bar scaled to the biggest, and the figures in words.
function BarRows({ rows, label, caption }) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <ul aria-label={caption} className="space-y-3">
      {rows.map((row) => (
        <li key={row.key}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
            <span className="font-medium">
              {row.label}
              {row.badge && <span className="ms-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">{row.badge}</span>}
            </span>
            <span className="tabular text-muted-foreground">{row.detail}</span>
          </div>
          <div aria-hidden="true" className="mt-1 h-2.5 overflow-hidden rounded-full bg-muted">
            <div className={cn('h-full rounded-full', row.muted ? 'bg-muted-foreground/40' : '')} style={{ width: `${(row.value / max) * 100}%`, background: row.muted ? undefined : 'var(--series-1)' }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function PaymentMix({ payments, soldOnCredit }) {
  const rows = payments.map((p) => ({
    key: p.method,
    label: METHOD_LABELS[p.method] ?? 'Other',
    value: p.amount,
    detail: `${formatINR(p.amount)} · ${p.orders} ${p.orders === 1 ? 'order' : 'orders'}`,
  }));
  if (soldOnCredit > 0) rows.push({ key: 'credit', label: 'Left on credit', value: soldOnCredit, detail: `${formatINR(soldOnCredit)} owed to you`, muted: true });
  return (
    <section aria-labelledby="pay-heading" className="rounded-xl border bg-card p-5 shadow-card">
      <h2 id="pay-heading" className="font-heading text-lg font-bold">How customers paid</h2>
      <p className="mb-4 mt-1 text-xs text-muted-foreground">Money received when the order was made, and what was left unpaid.</p>
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">No sales in this period.</p> : <BarRows rows={rows} caption="Payment methods" />}
    </section>
  );
}

export function WeekdayPattern({ weekdays }) {
  const busiest = weekdays.reduce((best, day) => (day.orders > best.orders ? day : best), weekdays[0]);
  const hasSales = busiest.orders > 0;
  const rows = weekdays.map((day) => ({
    key: day.day,
    label: day.day,
    value: day.orders,
    badge: hasSales && day.day === busiest.day ? 'Busiest' : null,
    detail: `${day.orders} ${day.orders === 1 ? 'order' : 'orders'} · ${formatINR(day.revenue)}`,
  }));
  return (
    <section aria-labelledby="week-heading" className="rounded-xl border bg-card p-5 shadow-card">
      <h2 id="week-heading" className="font-heading text-lg font-bold">Busiest days of the week</h2>
      <p className="mb-4 mt-1 text-xs text-muted-foreground">Orders in this period, grouped by weekday.</p>
      {hasSales ? <BarRows rows={rows} caption="Orders by weekday" /> : <p className="text-sm text-muted-foreground">No sales in this period.</p>}
    </section>
  );
}
