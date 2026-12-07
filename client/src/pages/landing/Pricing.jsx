import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { buttonStyles } from '@/components/common/AppButton';

// Mirrors server/src/constants/plans.js (the server decides what is actually charged).
// `yearly` is the per-month price when paying for 12 months at once (20% lower than monthly).
const PLANS = [
  {
    name: 'Starter',
    summary: 'For a single shop getting started.',
    monthly: 0,
    yearly: 0,
    features: ['Owner plus up to 2 staff accounts', 'Up to 100 products', 'Orders, customers and suppliers', 'Dashboard and PDF invoices'],
  },
  {
    name: 'Growth',
    summary: 'For a business with a small team.',
    monthly: 999,
    yearly: 799,
    popular: true,
    features: ['Owner plus up to 5 staff accounts', 'Unlimited products', 'Everything in Starter'],
  },
  {
    name: 'Scale',
    summary: 'For distributors with many people.',
    monthly: 2499,
    yearly: 1999,
    features: ['Unlimited staff accounts', 'Unlimited products', 'Everything in Growth'],
  },
];

const PERIODS = [
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly, 20% off' },
];

const rupees = (amount) => `₹${amount.toLocaleString('en-IN')}`;

export default function Pricing() {
  const [period, setPeriod] = useState('monthly');

  return (
    <section id="pricing" className="scroll-mt-20 border-t py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h2 className="max-w-2xl text-3xl font-extrabold tracking-tight sm:text-4xl">Pricing</h2>
            <p className="mt-4 max-w-xl text-muted-foreground">
              Start free, upgrade from inside the app. Pay with UPI, NetBanking or card through Razorpay. This project
              runs Razorpay in test mode, so no real money is taken. Prices are before tax.
            </p>
          </div>

          <div role="group" aria-label="Billing period" className="inline-flex rounded-md border border-field-border bg-card p-1">
            {PERIODS.map((option) => {
              const selected = period === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setPeriod(option.id)}
                  className="relative h-9 rounded px-4 text-sm font-medium"
                >
                  {selected && (
                    <motion.span
                      layoutId="billing-pill"
                      transition={{ type: 'spring', duration: 0.4 }}
                      className="bg-brand-gradient absolute inset-0 rounded"
                    />
                  )}
                  <span className={cn('relative', selected ? 'text-primary-foreground' : 'text-muted-foreground')}>
                    {option.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {PLANS.map((plan) => {
            const price = plan[period];
            return (
              <div
                key={plan.name}
                className={cn(
                  'flex flex-col rounded-xl border bg-card p-7',
                  plan.popular && 'border-primary shadow-xl shadow-primary/15 ring-1 ring-primary'
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-xl font-bold">{plan.name}</h3>
                  {plan.popular && (
                    <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                      Most popular
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{plan.summary}</p>

                <p className="mt-6 flex items-baseline gap-1">
                  <motion.span
                    key={`${plan.name}-${period}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="tabular font-heading text-4xl font-extrabold"
                  >
                    {price === 0 ? 'Free' : rupees(price)}
                  </motion.span>
                  {price > 0 && <span className="text-sm text-muted-foreground">per month</span>}
                </p>
                <p className="mt-1 h-5 text-xs text-muted-foreground">
                  {price > 0 && period === 'yearly' ? `Paid once for 12 months: ${rupees(price * 12)}` : ''}
                </p>

                <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <Check size={16} className="mt-0.5 shrink-0 text-success" aria-hidden="true" />
                      {feature}
                    </li>
                  ))}
                </ul>

                <Link
                  to={price > 0 ? `/app/billing?plan=${plan.name.toLowerCase()}&period=${period}` : '/register'}
                  className={buttonStyles({ variant: plan.popular ? 'primary' : 'secondary', className: 'mt-8 w-full' })}
                >
                  {price > 0 ? `Choose ${plan.name}` : 'Create your workspace'}
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
