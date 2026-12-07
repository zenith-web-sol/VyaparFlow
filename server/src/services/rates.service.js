import { ApiError } from '../utils/ApiError.js';

// Live exchange rates for the "show amounts in" setting. They are used for DISPLAY only:
// stored amounts and invoices never change. Source: open.er-api.com, free, no key.
// The answer is cached in memory so the page works fast and we call the source about
// four times a day at most. If the source is down, the last good answer is still used.
const SOURCE = 'https://open.er-api.com/v6/latest/USD';
const FRESH_MS = 6 * 60 * 60 * 1000;

let cache = null; // { rates, fetchedAt }
let pending = null;

export const resetRatesCache = () => {
  cache = null;
  pending = null;
};

async function download() {
  const response = await fetch(SOURCE, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`rate source answered ${response.status}`);
  const body = await response.json();
  if (body.result !== 'success' || typeof body.rates !== 'object') throw new Error('unexpected rate source answer');
  // Keep only sane numbers.
  const rates = Object.fromEntries(
    Object.entries(body.rates).filter(([code, value]) => /^[A-Z]{3}$/.test(code) && Number.isFinite(value) && value > 0)
  );
  if (!rates.USD || !rates.INR) throw new Error('rate source is missing USD or INR');
  return { rates, fetchedAt: Date.now() };
}

// Rates are per 1 USD. To convert: amount / rates[from] * rates[to].
export async function getRates() {
  if (cache && Date.now() - cache.fetchedAt < FRESH_MS) return shape(cache);
  try {
    pending ??= download().finally(() => (pending = null));
    cache = await pending;
  } catch (error) {
    if (!cache) throw new ApiError(503, 'Exchange rates are not available right now');
    console.error('Rates refresh failed, using older rates:', error.message);
  }
  return shape(cache);
}

const shape = ({ rates, fetchedAt }) => ({ base: 'USD', rates, updatedAt: new Date(fetchedAt).toISOString() });
