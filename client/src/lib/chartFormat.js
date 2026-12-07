import { formatCompactMoney } from '@/lib/currency';
import { numberLocale } from '@/lib/i18n';

// Short money for chart axes. Input is paise. See lib/currency.js.
export const formatCompactINR = formatCompactMoney;

const monthName = (month, year) =>
  new Intl.DateTimeFormat(numberLocale(), { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(year || 2000, month - 1, 1)));

// "2026-11-28" -> "28 Nov", "2026-11" -> "Nov 2026"
export function formatBucket(label) {
  const [year, month, day] = String(label).split('-');
  if (day) return `${Number(day)} ${monthName(Number(month), Number(year))}`;
  return `${monthName(Number(month), Number(year))} ${year}`;
}

// A plain-language date for tooltips and the table: "28 Nov 2026" / "Nov 2026"
export function formatBucketLong(label) {
  const [year, month, day] = String(label).split('-');
  return day ? `${Number(day)} ${monthName(Number(month), Number(year))} ${year}` : `${monthName(Number(month), Number(year))} ${year}`;
}

export const userTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  } catch {
    return 'Asia/Kolkata';
  }
};

// Today as YYYY-MM-DD in the user's time zone.
export const todayString = (tz = userTimeZone()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

export const addDays = (dateString, days) => {
  const [y, m, d] = dateString.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};
