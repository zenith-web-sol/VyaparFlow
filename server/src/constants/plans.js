// The server is the only place that decides what a plan costs and allows.
// Prices are in paise (₹999 = 99900), before tax. `yearly` is the price per month when
// paying for 12 months at once, so the amount charged is yearly * 12.
// Limits: null means unlimited.
export const PLANS = {
  starter: { id: 'starter', name: 'Starter', monthly: 0, yearly: 0, limits: { products: 100, staff: 2 } },
  growth: { id: 'growth', name: 'Growth', monthly: 99900, yearly: 79900, limits: { products: null, staff: 5 } },
  scale: { id: 'scale', name: 'Scale', monthly: 249900, yearly: 199900, limits: { products: null, staff: null } },
};

export const PLAN_IDS = Object.keys(PLANS);
export const PAID_PLAN_IDS = PLAN_IDS.filter((id) => PLANS[id].monthly > 0);
export const PERIODS = { monthly: { months: 1 }, yearly: { months: 12 } };

// Amount in paise for one purchase of `period` on `planId`.
export function priceFor(planId, period) {
  const plan = PLANS[planId];
  if (!plan || !PERIODS[period]) return null;
  return plan[period] * PERIODS[period].months;
}
