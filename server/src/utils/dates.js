import { AppError } from './AppError.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Parses a YYYY-MM-DD calendar string into a UTC midnight Date without timezone drift.
 */
export function parseCalendarDate(value, label = 'Date') {
  if (!value || typeof value !== 'string') {
    throw new AppError(`${label} is required in YYYY-MM-DD format`, 400);
  }
  const trimmed = value.trim().slice(0, 10);
  if (!ISO_DATE_RE.test(trimmed)) {
    throw new AppError(`${label} must be in YYYY-MM-DD format`, 400);
  }
  const [year, month, day] = trimmed.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new AppError(`${label} is not a valid calendar date`, 400);
  }
  return date;
}

/**
 * Returns today's calendar date at UTC midnight.
 */
export function getTodayUTC() {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

/**
 * Validates check-in and check-out dates and returns normalized UTC dates + numberOfNights.
 */
export function validateStayDates(checkInStr, checkOutStr, { allowPast = false } = {}) {
  const checkIn = parseCalendarDate(checkInStr, 'Arrival date');
  const checkOut = parseCalendarDate(checkOutStr, 'Departure date');

  if (!allowPast) {
    const today = getTodayUTC();
    if (checkIn < today) {
      throw new AppError('Arrival date cannot be in the past', 400);
    }
  }

  if (checkOut <= checkIn) {
    throw new AppError('Departure date must be at least one day after arrival date', 400);
  }

  const numberOfNights = Math.round((checkOut.getTime() - checkIn.getTime()) / MS_PER_DAY);
  if (numberOfNights < 1 || numberOfNights > 90) {
    throw new AppError('Stay duration must be between 1 and 90 nights', 400);
  }

  return { checkIn, checkOut, numberOfNights };
}

/**
 * Formats a Date into YYYY-MM-DD using UTC fields.
 */
export function formatDateISO(date) {
  const d = new Date(date);
  return d.toISOString().slice(0, 10);
}
