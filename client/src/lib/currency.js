import { api } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { useLocaleStore, bumpLocale } from '@/store/localeStore';
import { numberLocale } from '@/lib/i18n';

// Money is stored as integer paise (or the smallest unit) in the BUSINESS's own currency.
// "Show amounts in" only changes how amounts are SHOWN: they are converted at a live
// exchange rate for display. Nothing stored changes, and invoices always print the
// original currency.

export const DISPLAY_CURRENCIES = [
  'INR', 'USD', 'EUR', 'GBP', 'AED', 'SAR', 'QAR', 'KWD', 'OMR', 'JPY', 'CNY', 'HKD', 'SGD', 'MYR', 'THB', 'IDR',
  'KRW', 'AUD', 'NZD', 'CAD', 'CHF', 'SEK', 'NOK', 'DKK', 'RUB', 'TRY', 'BRL', 'MXN', 'ZAR', 'EGP', 'NGN', 'KES',
  'BDT', 'LKR', 'NPR', 'PKR',
];

const STORAGE_KEY = 'vf-currency';

export const baseCurrency = () => useAuthStore.getState().business?.currency || 'INR';

// The currency amounts are shown in right now (falls back to the business currency while
// rates are not loaded, so a screen never shows a wrong number).
function shownCurrency() {
  const { currency, rates } = useLocaleStore.getState();
  const base = baseCurrency();
  if (!currency || currency === base || !rates || !rates[currency] || !rates[base]) return { code: base, rate: 1 };
  return { code: currency, rate: rates[currency] / rates[base] };
}

export const displayCurrency = () => shownCurrency().code;
export const isConverted = () => displayCurrency() !== baseCurrency();

// paise (integer, business currency) -> number of units in the shown currency
const toUnits = (paise) => {
  const { rate } = shownCurrency();
  return ((paise ?? 0) / 100) * rate;
};

export function formatMoney(paise) {
  const { code } = shownCurrency();
  return new Intl.NumberFormat(numberLocale(), { style: 'currency', currency: code }).format(toUnits(paise));
}

// Short money for chart axes. Indian style (L, Cr) when showing rupees, otherwise the
// language's own compact form (1.2K, 3.4M, ...).
export function formatCompactMoney(paise) {
  const { code } = shownCurrency();
  const units = toUnits(paise);
  if (code === 'INR') {
    const abs = Math.abs(units);
    const trim = (n) => String(Math.round(n * 10) / 10).replace(/\.0$/, '');
    if (abs >= 1e7) return `₹${trim(units / 1e7)}Cr`;
    if (abs >= 1e5) return `₹${trim(units / 1e5)}L`;
    if (abs >= 1e3) return `₹${trim(units / 1e3)}K`;
    return `₹${Math.round(units)}`;
  }
  return new Intl.NumberFormat(numberLocale(), { style: 'currency', currency: code, notation: 'compact', maximumFractionDigits: 1 }).format(units);
}

// "₹", "$", "€": the symbol of the BUSINESS currency, for the labels of price inputs.
// People type amounts in the business currency, whatever the display currency is.
export function currencySymbol(code = baseCurrency()) {
  const part = new Intl.NumberFormat(numberLocale(), { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' })
    .formatToParts(0)
    .find((piece) => piece.type === 'currency');
  return part ? part.value : code;
}

export function currencyName(code) {
  try {
    return new Intl.DisplayNames([numberLocale().split('-u-')[0]], { type: 'currency' }).of(code) || code;
  } catch {
    return code;
  }
}

async function loadRates() {
  const { ratesStatus, ratesUpdatedAt } = useLocaleStore.getState();
  if (ratesStatus === 'loading') return;
  // Rates change slowly; reuse them for an hour.
  if (ratesStatus === 'ready' && Date.now() - new Date(ratesUpdatedAt).getTime() < 60 * 60 * 1000) return;
  useLocaleStore.setState({ ratesStatus: 'loading' });
  try {
    const { data } = await api.get('/rates');
    const { rates, updatedAt } = data.data;
    bumpLocale({ rates, ratesUpdatedAt: updatedAt, ratesStatus: 'ready' });
  } catch {
    bumpLocale({ ratesStatus: 'error' });
  }
}

// code: a currency code, or null to go back to the business currency.
export async function setDisplayCurrency(code) {
  try {
    if (code) localStorage.setItem(STORAGE_KEY, code);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* private mode */
  }
  bumpLocale({ currency: code || null });
  if (code && code !== baseCurrency()) await loadRates();
}

export function initCurrency() {
  let saved = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  if (saved && DISPLAY_CURRENCIES.includes(saved)) useLocaleStore.setState({ currency: saved });

  // Rates need a login (the server asks for one). Load them as soon as there is a session.
  useAuthStore.subscribe((state, previous) => {
    const justLoggedIn = state.status === 'authenticated' && previous.status !== 'authenticated';
    const { currency } = useLocaleStore.getState();
    if (justLoggedIn && currency && currency !== baseCurrency()) loadRates();
  });
  if (useAuthStore.getState().status === 'authenticated') loadRates();
}
