// "Today" and "this month" depend on where the business is. These helpers turn
// calendar days (YYYY-MM-DD) in an IANA time zone (for example Asia/Kolkata)
// into exact UTC moments, with no extra packages.

export const DEFAULT_TZ = 'Asia/Kolkata';

export function isValidTimeZone(tz) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

// How far ahead of UTC the zone is at a given moment, in milliseconds.
function offsetMs(utcMs, tz) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(utcMs));
  const get = (type) => Number(parts.find((part) => part.type === type).value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

// The moment a calendar day begins in the zone (midnight there).
export function startOfDay(dateString, tz) {
  const [y, m, d] = dateString.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d);
  let time = guess - offsetMs(guess, tz);
  const again = guess - offsetMs(time, tz); // corrects the guess across a daylight-saving change
  if (again !== time) time = again;
  return new Date(time);
}

// "2026-11-28" for a moment, as seen in the zone.
export function dayString(date, tz) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export function addDays(dateString, days) {
  const [y, m, d] = dateString.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function daysBetween(fromString, toString) {
  const [fy, fm, fd] = fromString.split('-').map(Number);
  const [ty, tm, td] = toString.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
}

export const monthStart = (dateString) => `${dateString.slice(0, 7)}-01`;
