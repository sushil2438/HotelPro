const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Returns today's local calendar date as YYYY-MM-DD without UTC off-by-one drift.
 */
export function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Adds N calendar days to a YYYY-MM-DD string using UTC calendar arithmetic (location-agnostic).
 */
export function addDaysISO(isoDate, days) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d) + days * MS_PER_DAY;
  return new Date(utc).toISOString().slice(0, 10);
}

/**
 * Calculates number of nights between two YYYY-MM-DD strings.
 */
export function calcNights(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  const [y1, m1, d1] = checkIn.slice(0, 10).split('-').map(Number);
  const [y2, m2, d2] = checkOut.slice(0, 10).split('-').map(Number);
  const diff = Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1);
  return diff > 0 ? Math.round(diff / MS_PER_DAY) : 0;
}

/**
 * Formats an ISO date or YYYY-MM-DD string as a calendar date without local timezone shift.
 */
export function formatDisplayDate(value) {
  if (!value) return '—';
  const iso = typeof value === 'string' ? value.slice(0, 10) : new Date(value).toISOString().slice(0, 10);
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return '—';
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(utcDate);
}

export function formatCurrency(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}
