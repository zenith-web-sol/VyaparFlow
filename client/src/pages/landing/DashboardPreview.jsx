import { useLayoutEffect, useRef } from 'react';
import { LayoutDashboard, Package, ShoppingCart, Users, Truck, BarChart3 } from 'lucide-react';
import { gsap } from '@/lib/gsap';
import { cn } from '@/lib/utils';

// All figures on this page are invented sample data, not real records.
const REVENUE = [32, 38, 35, 44, 41, 52, 49, 58, 55, 63, 60, 72, 68, 79];
const PROFIT = REVENUE.map((value) => Math.round(value * 0.22)); // estimate: revenue minus cost
const CHART = { width: 600, height: 150, pad: 8 };

function toPoints(data) {
  const max = Math.max(...REVENUE); // both lines share one scale so they compare honestly
  return data.map((value, index) => [
    (index / (data.length - 1)) * CHART.width,
    CHART.pad + (1 - value / max) * (CHART.height - CHART.pad * 2),
  ]);
}
const toPath = (points) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');

const REVENUE_LINE = toPath(toPoints(REVENUE));
const REVENUE_AREA = `${REVENUE_LINE} L${CHART.width} ${CHART.height} L0 ${CHART.height} Z`;
const PROFIT_LINE = toPath(toPoints(PROFIT));

const NAV = [
  { label: 'Dashboard', icon: LayoutDashboard, active: true },
  { label: 'Products', icon: Package },
  { label: 'Orders', icon: ShoppingCart },
  { label: 'Customers', icon: Users },
  { label: 'Suppliers', icon: Truck },
  { label: 'Analytics', icon: BarChart3 },
];

const STATS = [
  { label: 'Revenue (30 days)', value: '₹4,82,500', note: '+12.4%' },
  { label: 'Orders', value: '126', note: '+8' },
  { label: 'Products', value: '348', note: null },
  { label: 'Low stock', value: '7', note: 'needs attention' },
];

const ORDERS = [
  { id: '#1043', customer: 'Gupta Stores', amount: '₹48,735', status: 'Processing', tone: 'text-warning bg-warning/15' },
  { id: '#1042', customer: 'Verma Kirana', amount: '₹7,450', status: 'Completed', tone: 'text-success bg-success/15' },
  { id: '#1041', customer: 'Singh Traders', amount: '₹21,300', status: 'Pending', tone: 'text-muted-foreground bg-muted' },
];

const LOW_STOCK = [
  { name: 'Basmati Rice 25 kg', left: 8, min: 20 },
  { name: 'Mustard Oil 5 L', left: 5, min: 15 },
  { name: 'Sugar 50 kg', left: 11, min: 25 },
];

export default function DashboardPreview() {
  const root = useRef(null);

  // One scroll-linked moment: the dashboard rises and flattens into place as it
  // enters, and the revenue line draws itself. Skipped for reduced motion.
  useLayoutEffect(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        gsap.fromTo(
          '[data-preview="frame"]',
          { y: 70, rotateX: 9, scale: 0.97 },
          {
            y: 0,
            rotateX: 0,
            scale: 1,
            ease: 'none',
            scrollTrigger: { trigger: root.current, start: 'top 80%', end: 'top 25%', scrub: 0.6 },
          }
        );
        gsap.fromTo(
          '[data-preview="line"]',
          { strokeDashoffset: 1 },
          {
            strokeDashoffset: 0,
            duration: 1.6,
            ease: 'power2.out',
            scrollTrigger: { trigger: root.current, start: 'top 45%', once: true },
          }
        );
      }, root);
      return () => ctx.revert();
    });
    return () => mm.revert();
  }, []);

  return (
    <section id="preview" ref={root} className="scroll-mt-20 border-t py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 className="max-w-2xl text-3xl font-extrabold tracking-tight sm:text-4xl">
          Your whole business on one screen
        </h2>
        <p className="mt-4 max-w-xl text-muted-foreground">
          Revenue, orders, stock levels and recent activity, all read from your own records.
        </p>

        <div className="mt-12" style={{ perspective: '1400px' }}>
          <div
            data-preview="frame"
            role="img"
            aria-label="Illustration of the VyaparFlow dashboard with sample data: revenue and estimated profit chart, recent orders and low-stock products."
            className="origin-top overflow-hidden rounded-xl border bg-card shadow-card"
          >
            <div className="flex items-center justify-between border-b bg-muted/50 px-4 py-2.5 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-danger/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-warning/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-success/70" />
              </span>
              <span>Sample data</span>
            </div>

            <div className="grid md:grid-cols-[11rem_1fr]">
              <nav className="hidden border-r p-3 md:block">
                <ul className="space-y-1 text-sm">
                  {NAV.map(({ label, icon: Icon, active }) => (
                    <li
                      key={label}
                      className={cn(
                        'flex items-center gap-2.5 rounded-md px-2.5 py-2',
                        active ? 'bg-primary/10 font-semibold text-primary' : 'text-muted-foreground'
                      )}
                    >
                      <Icon size={16} />
                      {label}
                    </li>
                  ))}
                </ul>
              </nav>

              <div className="space-y-4 p-4 sm:p-5">
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {STATS.map((stat) => (
                    <div key={stat.label} className="rounded-lg border p-3">
                      <p className="text-xs text-muted-foreground">{stat.label}</p>
                      <p className="tabular mt-1 font-heading text-xl font-extrabold">{stat.value}</p>
                      {stat.note && <p className="mt-0.5 text-xs text-success">{stat.note}</p>}
                    </div>
                  ))}
                </div>

                <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
                  <div className="rounded-lg border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold">Revenue and estimated profit</p>
                      <p className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <span className="h-0.5 w-4 rounded bg-primary" /> Revenue
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="h-0.5 w-4 rounded border-t-2 border-dashed border-success" /> Profit
                        </span>
                      </p>
                    </div>
                    <svg viewBox={`0 0 ${CHART.width} ${CHART.height}`} className="mt-3 h-auto w-full">
                      <defs>
                        <linearGradient id="vf-preview-area" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" style={{ stopColor: 'var(--primary)', stopOpacity: 0.28 }} />
                          <stop offset="100%" style={{ stopColor: 'var(--primary)', stopOpacity: 0 }} />
                        </linearGradient>
                      </defs>
                      <path d={REVENUE_AREA} fill="url(#vf-preview-area)" />
                      <path
                        data-preview="line"
                        d={REVENUE_LINE}
                        pathLength="1"
                        strokeDasharray="1"
                        fill="none"
                        strokeWidth="2.5"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        style={{ stroke: 'var(--primary)' }}
                      />
                      <path
                        d={PROFIT_LINE}
                        fill="none"
                        strokeWidth="2"
                        strokeDasharray="6 5"
                        strokeLinejoin="round"
                        style={{ stroke: 'var(--success)' }}
                      />
                    </svg>
                  </div>

                  <div className="rounded-lg border p-4">
                    <p className="text-sm font-semibold">Low stock</p>
                    <ul className="mt-3 space-y-3 text-sm">
                      {LOW_STOCK.map((item) => (
                        <li key={item.name}>
                          <div className="flex justify-between gap-2">
                            <span>{item.name}</span>
                            <span className="tabular text-warning">{item.left} left</span>
                          </div>
                          <div className="mt-1.5 h-1.5 rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-warning"
                              style={{ width: `${Math.round((item.left / item.min) * 100)}%` }}
                            />
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="rounded-lg border p-4">
                  <p className="text-sm font-semibold">Recent orders</p>
                  <ul className="mt-3 divide-y text-sm">
                    {ORDERS.map((order) => (
                      <li key={order.id} className="flex items-center justify-between gap-3 py-2.5">
                        <span className="flex items-center gap-3">
                          <span className="tabular text-muted-foreground">{order.id}</span>
                          {order.customer}
                        </span>
                        <span className="flex items-center gap-3">
                          <span className="tabular hidden sm:inline">{order.amount}</span>
                          <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', order.tone)}>
                            {order.status}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
