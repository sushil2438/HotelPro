import Booking from '../models/Booking.js';

/**
 * Active booking statuses that reserve room inventory for a date range.
 * Standard same-day turnover is permitted: [checkIn, checkOut) half-open interval.
 * Overlap exists iff existing.checkIn < reqCheckOut && existing.checkOut > reqCheckIn.
 */
export const BLOCKING_BOOKING_STATUSES = ['Confirmed', 'Pending Payment'];

export async function findOverlappingBookingIds(checkIn, checkOut, excludeBookingId = null) {
  const query = {
    bookingStatus: { $in: BLOCKING_BOOKING_STATUSES },
    checkIn: { $lt: checkOut },
    checkOut: { $gt: checkIn },
  };
  if (excludeBookingId) {
    query._id = { $ne: excludeBookingId };
  }
  const overlapping = await Booking.find(query).select('roomId').lean();
  return overlapping.map((b) => b.roomId);
}

export async function isRoomAvailableForDates(roomId, checkIn, checkOut, excludeBookingId = null) {
  const query = {
    roomId,
    bookingStatus: { $in: BLOCKING_BOOKING_STATUSES },
    checkIn: { $lt: checkOut },
    checkOut: { $gt: checkIn },
  };
  if (excludeBookingId) {
    query._id = { $ne: excludeBookingId };
  }
  const conflict = await Booking.findOne(query).select('_id bookingId checkIn checkOut').lean();
  return !conflict;
}
