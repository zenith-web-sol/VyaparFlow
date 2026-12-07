import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { formatMoney } from '@/lib/currency';
import { currentLocale } from '@/lib/i18n';

// Combine class names and resolve Tailwind conflicts (the last one wins).
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

// "Sharma Traders" -> "ST", "Ravi" -> "R" (used for avatars)
export function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const letters = parts.length === 1 ? parts[0][0] : parts[0][0] + parts[parts.length - 1][0];
  return letters.toUpperCase();
}

// Money arrives from the API as integer paise. Format only at display time. The name is
// old: it formats in the business currency, or in the "show amounts in" currency the
// person picked (see lib/currency.js).
export const formatINR = formatMoney;

// Prices are typed in rupees but stored and sent as integer paise.
// "120" -> 12000, "120.5" -> 12050, "1,200.75" -> 120075. Returns null if the
// text is not a valid amount. Works on the text itself, so there is no
// floating-point rounding (0.1 + 0.2 style errors).
export function rupeesToPaise(input) {
  const text = String(input ?? '').trim().replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [rupees, fraction = ''] = text.split('.');
  return Number(rupees) * 100 + Number(fraction.padEnd(2, '0'));
}

// 12050 -> "120.50", 12000 -> "120" (for filling an input)
export function paiseToRupees(paise) {
  const rupees = Math.floor(paise / 100);
  const rest = String(paise % 100).padStart(2, '0');
  return rest === '00' ? String(rupees) : `${rupees}.${rest}`;
}

// "26 Nov 2026, 3:05 pm" in the viewer's own time zone.
export function formatDateTime(value) {
  return new Intl.DateTimeFormat(`${currentLocale()}-u-nu-latn`, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}
