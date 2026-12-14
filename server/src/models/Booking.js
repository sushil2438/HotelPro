import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema(
  {
    bookingId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Customer reference is required'],
      index: true,
    },
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: [true, 'Room reference is required'],
      index: true,
    },
    checkIn: {
      type: Date,
      required: [true, 'Arrival date is required'],
    },
    checkOut: {
      type: Date,
      required: [true, 'Departure date is required'],
    },
    numberOfNights: {
      type: Number,
      required: true,
      min: [1, 'Booking must be at least 1 night'],
    },
    totalAmount: {
      type: Number,
      required: true,
      min: [0, 'Total amount cannot be negative'],
    },
    bookingStatus: {
      type: String,
      enum: {
        values: ['Pending Payment', 'Confirmed', 'Cancelled', 'Completed'],
        message: 'Invalid booking status',
      },
      default: 'Pending Payment',
    },
    paymentStatus: {
      type: String,
      enum: {
        values: ['Pending', 'Paid', 'Cash on Arrival', 'Failed', 'Refunded'],
        message: 'Invalid payment status',
      },
      default: 'Pending',
    },
    cancellationReason: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    cancelledAt: {
      type: Date,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    versionKey: false,
  }
);

bookingSchema.index({ roomId: 1, bookingStatus: 1, checkIn: 1, checkOut: 1 });
bookingSchema.index({ customerId: 1, createdAt: -1 });
bookingSchema.index({ bookingStatus: 1, createdAt: -1 });

bookingSchema.pre('validate', function validateDates(next) {
  if (this.checkIn && this.checkOut && this.checkOut <= this.checkIn) {
    return next(new Error('Departure date must be strictly after arrival date'));
  }
  next();
});

const Booking = mongoose.model('Booking', bookingSchema);
export default Booking;
