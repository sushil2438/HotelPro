import crypto from 'crypto';
import Booking from '../models/Booking.js';
import Room from '../models/Room.js';
import Payment from '../models/Payment.js';
import { AppError } from '../utils/AppError.js';
import { getTodayUTC, validateStayDates } from '../utils/dates.js';
import { isRoomAvailableForDates } from '../utils/availability.js';

function generateBookingCode(checkInDate) {
  const datePart = checkInDate.toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `HP-${datePart}-${randomPart}`;
}

export async function createBooking(req, res, next) {
  try {
    const { roomId, checkIn, checkOut } = req.body || {};
    if (!roomId) {
      return next(new AppError('Room selection is required.', 400));
    }

    const { checkIn: checkInDate, checkOut: checkOutDate, numberOfNights } =
      validateStayDates(checkIn, checkOut);

    const room = await Room.findById(roomId);
    if (!room) {
      return next(new AppError('Selected room does not exist.', 404));
    }
    if (room.status !== 'Available') {
      return next(
        new AppError(
          `Room ${room.roomNumber} is currently marked as ${room.status} and cannot be booked.`,
          409
        )
      );
    }

    const available = await isRoomAvailableForDates(room._id, checkInDate, checkOutDate);
    if (!available) {
      return next(
        new AppError(
          `Room ${room.roomNumber} is already reserved for overlapping dates. Please choose different dates or another room.`,
          409
        )
      );
    }

    // Server-side authoritative pricing prevents client-side price manipulation
    const totalAmount = room.pricePerNight * numberOfNights;

    const booking = await Booking.create({
      bookingId: generateBookingCode(checkInDate),
      customerId: req.user._id,
      roomId: room._id,
      checkIn: checkInDate,
      checkOut: checkOutDate,
      numberOfNights,
      totalAmount,
      bookingStatus: 'Pending Payment',
      paymentStatus: 'Pending',
    });

    const populated = await Booking.findById(booking._id)
      .populate('customerId', 'name email phone')
      .populate('roomId', 'roomNumber roomType pricePerNight capacity images')
      .lean();

    return res.status(201).json({
      success: true,
      message: 'Booking created. Please complete payment to confirm your reservation.',
      booking: populated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMyBookings(req, res, next) {
  try {
    const bookings = await Booking.find({ customerId: req.user._id })
      .populate('customerId', 'name email phone')
      .populate('roomId', 'roomNumber roomType pricePerNight capacity images amenities')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getAllBookings(req, res, next) {
  try {
    const { status, q } = req.query;
    const filter = {};
    if (status && status !== 'ALL') {
      filter.bookingStatus = status;
    }

    let bookings = await Booking.find(filter)
      .populate('customerId', 'name email phone accountStatus')
      .populate('roomId', 'roomNumber roomType pricePerNight images')
      .sort({ createdAt: -1 })
      .lean();

    if (q && q.trim()) {
      const term = q.trim().toLowerCase();
      bookings = bookings.filter((b) => {
        const custName = b.customerId?.name?.toLowerCase() || '';
        const custPhone = b.customerId?.phone?.toLowerCase() || '';
        const custEmail = b.customerId?.email?.toLowerCase() || '';
        const roomType = b.roomId?.roomType?.toLowerCase() || '';
        const roomNum = b.roomId?.roomNumber?.toLowerCase() || '';
        const code = b.bookingId?.toLowerCase() || '';
        return (
          code.includes(term) ||
          custName.includes(term) ||
          custPhone.includes(term) ||
          custEmail.includes(term) ||
          roomType.includes(term) ||
          roomNum.includes(term)
        );
      });
    }

    return res.status(200).json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getBookingById(req, res, next) {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('customerId', 'name email phone')
      .populate('roomId', 'roomNumber roomType pricePerNight capacity images amenities')
      .lean();

    if (!booking) {
      return next(new AppError('Booking not found.', 404));
    }

    const ownerId = booking.customerId?._id || booking.customerId;
    if (req.user.role !== 'ADMIN' && ownerId.toString() !== req.user._id.toString()) {
      return next(new AppError('Access denied. You can only view your own bookings.', 403));
    }

    const payment = await Payment.findOne({ bookingId: booking._id }).sort({ paymentDate: -1 }).lean();

    return res.status(200).json({
      success: true,
      booking,
      payment: payment || null,
    });
  } catch (err) {
    return next(err);
  }
}

export async function cancelBooking(req, res, next) {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return next(new AppError('Booking not found.', 404));
    }

    if (
      req.user.role !== 'ADMIN' &&
      booking.customerId.toString() !== req.user._id.toString()
    ) {
      return next(new AppError('Access denied. You cannot cancel another customer’s booking.', 403));
    }

    if (booking.bookingStatus === 'Cancelled') {
      return next(new AppError('This booking has already been cancelled.', 400));
    }

    if (booking.bookingStatus === 'Completed') {
      return next(new AppError('Completed bookings cannot be cancelled.', 400));
    }

    const today = getTodayUTC();
    if (booking.checkOut <= today && req.user.role !== 'ADMIN') {
      return next(
        new AppError('Bookings cannot be cancelled on or after the departure date.', 400)
      );
    }

    booking.bookingStatus = 'Cancelled';
    booking.cancelledAt = new Date();
    if (req.body?.reason) {
      booking.cancellationReason = String(req.body.reason).trim().slice(0, 300);
    }

    if (booking.paymentStatus === 'Paid') {
      booking.paymentStatus = 'Refunded';
      await Payment.updateMany(
        { bookingId: booking._id, paymentStatus: 'Completed' },
        { $set: { paymentStatus: 'Refunded' } }
      );
    }

    await booking.save();

    const updated = await Booking.findById(booking._id)
      .populate('customerId', 'name email phone')
      .populate('roomId', 'roomNumber roomType pricePerNight capacity images')
      .lean();

    return res.status(200).json({
      success: true,
      message: 'Booking cancelled successfully.',
      booking: updated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateBookingStatus(req, res, next) {
  try {
    const { bookingStatus } = req.body || {};
    const allowed = ['Pending Payment', 'Confirmed', 'Cancelled', 'Completed'];
    if (!allowed.includes(bookingStatus)) {
      return next(new AppError('Invalid booking status value.', 400));
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return next(new AppError('Booking not found.', 404));
    }

    // Prevent re-activating a cancelled/completed booking onto dates already reserved by another booking
    if (['Confirmed', 'Pending Payment'].includes(bookingStatus)) {
      const room = await Room.findById(booking.roomId).lean();
      if (!room || room.status !== 'Available') {
        return next(new AppError('Cannot confirm booking because the room is not available.', 409));
      }
      const available = await isRoomAvailableForDates(
        booking.roomId,
        booking.checkIn,
        booking.checkOut,
        booking._id
      );
      if (!available) {
        return next(
          new AppError(
            'Cannot confirm booking because another active reservation overlaps these dates.',
            409
          )
        );
      }
    }

    booking.bookingStatus = bookingStatus;
    if (bookingStatus === 'Cancelled' && !booking.cancelledAt) {
      booking.cancelledAt = new Date();
    }
    if (bookingStatus === 'Completed' && booking.paymentStatus === 'Cash on Arrival') {
      booking.paymentStatus = 'Paid';
      await Payment.updateMany(
        { bookingId: booking._id, paymentMethod: 'CASH', paymentStatus: 'Pending' },
        { $set: { paymentStatus: 'Completed' } }
      );
    }

    await booking.save();

    const updated = await Booking.findById(booking._id)
      .populate('customerId', 'name email phone')
      .populate('roomId', 'roomNumber roomType pricePerNight images')
      .lean();

    return res.status(200).json({
      success: true,
      message: `Booking ${updated.bookingId} marked as ${bookingStatus}.`,
      booking: updated,
    });
  } catch (err) {
    return next(err);
  }
}
