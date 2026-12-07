import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, Check, Download, FlaskConical } from 'lucide-react';
import { useApiList } from '@/hooks/useApiList';
import { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import { toast } from '@/store/toastStore';
import PageHeader from '@/components/common/PageHeader';
import AppButton from '@/components/common/AppButton';
import { CardGridSkeleton } from '@/components/common/Skeletons';
import { getBilling, listPayments, startCheckout, verifyPayment, downloadReceipt, loadRazorpay } from './billingApi';

// Plans are charged in Indian rupees by Razorpay, whatever display currency is chosen,
// so this page always shows real rupees (it does not use the converting formatter).
const inr = (paise) => `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const day = (value) => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const paidPlan = (plan) => plan.monthly > 0;

const FEATURES = {
  starter: ['Owner plus up to 2 staff accounts', 'Up to 100 products', 'Orders, customers, suppliers', 'Dashboard and PDF invoices'],
  growth: ['Owner plus up to 5 staff accounts', 'Unlimited products', 'Everything in Starter'],
  scale: ['Unlimited staff accounts', 'Unlimited products', 'Everything in Growth'],
};

const PERIODS = [
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly, 20% off' },
];

export default function BillingPage() {
  const billing = useApiList(getBilling, {});
  const payments = useApiList(listPayments, {});
  const [searchParams] = useSearchParams();
  const [period, setPeriod] = useState(searchParams.get('period') === 'yearly' ? 'yearly' : 'monthly');
  const periodTouched = useRef(searchParams.has('period'));
  const [busyPlan, setBusyPlan] = useState('');
  const [downloading, setDownloading] = useState('');

  const data = billing.data;

  // Open on the billing period you are actually on (unless you picked one yourself or
  // arrived from a pricing button that named one).
  const currentPeriod = data?.subscription?.active ? data.subscription.period : null;
  useEffect(() => {
    if (currentPeriod && !periodTouched.current) setPeriod(currentPeriod);
  }, [currentPeriod]);

  const refresh = () => {
    billing.reload();
    payments.reload();
  };

  async function buy(plan) {
    setBusyPlan(plan);
    try {
      const [Razorpay, order] = await Promise.all([loadRazorpay(), startCheckout({ plan, period })]);
      await new Promise((resolve) => {
        const checkout = new Razorpay({
          key: order.keyId,
          order_id: order.orderId,
          amount: order.amount,
          currency: order.currency,
          name: 'VyaparFlow',
          description: order.description,
          prefill: order.prefill,
          theme: { color: '#2563eb' },
          // Success: the browser only HOLDS Razorpay's proof. Our server checks it.
          handler: async (response) => {
            try {
              await verifyPayment(response);
              toast.success('Payment received. Your plan is active.');
              refresh();
            } catch (error) {
              toast.error(getErrorMessage(error));
            }
            resolve();
          },
          modal: { ondismiss: resolve },
        });
        checkout.on('payment.failed', (failure) => toast.error(failure?.error?.description || 'The payment did not go through.'));
        checkout.open();
      });
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyPlan('');
    }
  }

  async function receipt(payment) {
    setDownloading(payment.id);
    try {
      await downloadReceipt(payment.id, payment.receiptNumber);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDownloading('');
    }
  }

  return (
    <div>
      <PageHeader title="Plan and billing" description="Your current plan, upgrades and payment receipts." />

      {billing.error && (
        <div role="alert" className="mb-6 flex items-start gap-2 rounded-lg border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
          <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          {billing.error}
        </div>
      )}

      {!data && !billing.error && <CardGridSkeleton />}

      {data && (
        <>
          {data.testMode && (
            <div className="mb-6 flex items-start gap-2 rounded-lg border bg-muted/50 p-4 text-sm">
              <FlaskConical size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
              <p>
                Razorpay is in <strong>test mode</strong>. No real money moves. In the checkout use UPI id <code>success@razorpay</code>,
                Indian test card <code>4386 2894 0766 0153</code> (any future expiry, any CVV; click Success if a bank page appears), or pick NetBanking and choose a test bank.
              </p>
            </div>
          )}
          {!data.configured && (
            <div role="alert" className="mb-6 rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm">
              Payments are not set up on this server yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to the server environment to enable upgrades.
            </div>
          )}

          <section aria-labelledby="current-plan" className="mb-8 rounded-xl border bg-card p-6 shadow-card">
            <h2 id="current-plan" className="text-sm font-semibold text-muted-foreground">Current plan</h2>
            <p className="mt-1 font-heading text-2xl font-extrabold">{data.plans.find((p) => p.id === data.subscription.plan)?.name}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {data.subscription.active
                ? `Active until ${day(data.subscription.currentPeriodEnd)}.`
                : data.subscription.expired
                  ? 'Your paid plan has ended, so you are back on Starter.'
                  : 'Free, with no expiry.'}
            </p>
            <p className="mt-3 text-sm">
              Using {data.usage.products} products and {data.usage.staff} staff accounts.
            </p>
          </section>

          <div role="group" aria-label="Billing period" className="mb-6 inline-flex rounded-md border border-field-border bg-card p-1">
            {PERIODS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={period === option.id}
                onClick={() => {
                  periodTouched.current = true;
                  setPeriod(option.id);
                }}
                className={cn('h-9 rounded px-4 text-sm font-medium', period === option.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {data.plans.map((plan) => {
              const samePlan = data.subscription.plan === plan.id;
              const current = samePlan && (!paidPlan(plan) || data.subscription.period === period);
              const perMonth = plan[period];
              const total = perMonth * (period === 'yearly' ? 12 : 1);
              const paid = paidPlan(plan);
              return (
                <div key={plan.id} className={cn('flex flex-col rounded-xl border bg-card p-6', current && 'border-primary ring-1 ring-primary')}>
                  <h3 className="text-lg font-bold">{plan.name}</h3>
                  <p className="mt-4 font-heading text-3xl font-extrabold">{paid ? inr(perMonth) : 'Free'}</p>
                  <p className="min-h-5 text-xs text-muted-foreground">
                    {current && paid && <span className="font-semibold text-primary">Your plan ({data.subscription.period}). </span>}
                    {paid ? (period === 'yearly' ? `per month, ${inr(total)} billed once for 12 months` : 'for 1 month, billed once') : ''}
                  </p>
                  <ul className="mt-4 flex-1 space-y-2 text-sm">
                    {FEATURES[plan.id].map((feature) => (
                      <li key={feature} className="flex items-start gap-2">
                        <Check size={16} className="mt-0.5 shrink-0 text-success" aria-hidden="true" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  {paid ? (
                    <AppButton
                      className="mt-6 w-full"
                      variant={current ? 'secondary' : 'primary'}
                      loading={busyPlan === plan.id}
                      disabled={!data.configured || Boolean(busyPlan)}
                      onClick={() => buy(plan.id)}
                    >
                      {current ? `Renew ${plan.name}` : samePlan ? `Switch to ${period}` : `Choose ${plan.name}`}
                    </AppButton>
                  ) : (
                    <p className="mt-6 text-center text-sm text-muted-foreground">{current ? 'Your plan' : 'Included for everyone'}</p>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Prices are before tax. Each payment buys one period; nothing renews automatically. Paying for the same plan again adds time after your current period.
          </p>
        </>
      )}

      <section aria-labelledby="receipts" className="mt-10">
        <h2 id="receipts" className="text-lg font-bold">Receipts</h2>
        {payments.data?.items?.length === 0 && <p className="mt-2 text-sm text-muted-foreground">No payments yet.</p>}
        <ul className="mt-3 divide-y rounded-xl border bg-card">
          {payments.data?.items?.map((payment) => (
            <li key={payment.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
              <div>
                <p className="font-semibold">
                  {payment.plan[0].toUpperCase() + payment.plan.slice(1)}, {payment.period} · {inr(payment.amount)}
                </p>
                <p className="text-muted-foreground">
                  {payment.receiptNumber} · paid {day(payment.paidAt)} · covers {day(payment.periodStart)} to {day(payment.periodEnd)}
                </p>
              </div>
              <AppButton variant="secondary" size="sm" loading={downloading === payment.id} onClick={() => receipt(payment)}>
                <Download size={14} aria-hidden="true" />
                Receipt
              </AppButton>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
