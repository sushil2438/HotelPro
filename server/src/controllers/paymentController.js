import crypto from 'crypto';
import Booking from '../models/Booking.js';
import Payment from '../models/Payment.js';
import Room from '../models/Room.js';
import { AppError } from '../utils/AppError.js';
import { isRoomAvailableForDates } from '../utils/availability.js';

function generateTxnRef(paymentMethod) {
  const prefix = paymentMethod === 'CASH' ? 'CASH' : 'SIM';
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `${prefix}-${Date.now().toString().slice(-6)}-${rand}`;
}

export async function createPayment(req, res, next) {
  try {
    const { bookingId, paymentMethod, simulateOutcome = 'SUCCESS' } = req.body || {};

    if (!bookingId) {
      return next(new AppError('Booking ID is required.', 400));
    }
    if (!['CASH', 'SIMULATED_ONLINE'].includes(paymentMethod)) {
      return next(
        new AppError('Invalid payment method. Choose CASH or SIMULATED_ONLINE.', 400)
      );
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return next(new AppError('Booking not found.', 404));
    }

    if (
      req.user.role !== 'ADMIN' &&
      booking.customerId.toString() !== req.user._id.toString()
    ) {
      return next(new AppError('Access denied. You cannot pay for another customer’s booking.', 403));
    }

    if (booking.bookingStatus === 'Cancelled') {
      return next(new AppError('Cannot process payment for a cancelled booking.', 400));
    }
    if (booking.bookingStatus === 'Confirmed' || booking.bookingStatus === 'Completed') {
      return next(new AppError('This booking has already been confirmed.', 400));
    }

    const room = await Room.findById(booking.roomId);
    if (!room || room.status !== 'Available') {
      return next(new AppError('Selected room is no longer available.', 409));
    }

    const stillAvailable = await isRoomAvailableForDates(
      booking.roomId,
      booking.checkIn,
      booking.checkOut,
      booking._id
    );
    if (!stillAvailable) {
      return next(
        new AppError(
          'Dates are no longer available for this room. Please create a new reservation.',
          409
        )
      );
    }

    const amount = booking.totalAmount;
    const txnRef = generateTxnRef(paymentMethod);

    if (paymentMethod === 'SIMULATED_ONLINE' && simulateOutcome === 'FAIL') {
      const failedPayment = await Payment.create({
        bookingId: booking._id,
        customerId: booking.customerId,
        amount,
        paymentMethod,
        transactionReference: txnRef,
        paymentStatus: 'Failed',
        isSimulated: true,
        simulationNote:
          'Simulated online payment declined (academic gateway test — no real card processed).',
      });

      booking.paymentStatus = 'Failed';
      await booking.save();

      return res.status(402).json({
        success: false,
        message: 'Simulated online payment was declined. Please retry or choose Cash payment.',
        payment: failedPayment,
        booking,
      });
    }

    const isCash = paymentMethod === 'CASH';
    const payment = await Payment.create({
      bookingId: booking._id,
      customerId: booking.customerId,
      amount,
      paymentMethod,
      transactionReference: txnRef,
      paymentStatus: isCash ? 'Pending' : 'Completed',
      isSimulated: true,
      simulationNote: isCash
        ? 'Simulated Cash-on-Arrival reservation guarantee — settle at hotel check-in desk.'
        : 'Simulated online payment approved (academic gateway — no real card details stored).',
    });

    booking.paymentStatus = isCash ? 'Cash on Arrival' : 'Paid';
    booking.bookingStatus = 'Confirmed';
    await booking.save();

    const populatedBooking = await Booking.findById(booking._id)
      .populate('customerId', 'name email phone')
      .populate('roomId', 'roomNumber roomType pricePerNight images')
      .lean();

    return res.status(201).json({
      success: true,
      message: isCash
        ? 'Reservation confirmed with Cash on Arrival.'
        : 'Simulated payment successful! Your booking is now confirmed.',
      payment,
      booking: populatedBooking,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getPayments(req, res, next) {
  try {
    const filter = req.user.role === 'ADMIN' ? {} : { customerId: req.user._id };
    const payments = await Payment.find(filter)
      .populate('bookingId', 'bookingId checkIn checkOut totalAmount bookingStatus')
      .populate('customerId', 'name email phone')
      .sort({ paymentDate: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: payments.length,
      payments,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getPaymentById(req, res, next) {
  try {
    const payment = await Payment.findById(req.params.id)
      .populate('bookingId', 'bookingId checkIn checkOut totalAmount bookingStatus paymentStatus')
      .populate('customerId', 'name email phone')
      .lean();

    if (!payment) {
      return next(new AppError('Payment record not found.', 404));
    }

    const ownerId = payment.customerId?._id || payment.customerId;
    if (req.user.role !== 'ADMIN' && ownerId.toString() !== req.user._id.toString()) {
      return next(new AppError('Access denied.', 403));
    }

    return res.status(200).json({
      success: true,
      payment,
    });
  } catch (err) {
    return next(err);
  }
}
