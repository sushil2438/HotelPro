import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: [true, 'Booking reference is required'],
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Customer reference is required'],
      index: true,
    },
    amount: {
      type: Number,
      required: [true, 'Payment amount is required'],
      min: [0, 'Payment amount cannot be negative'],
    },
    paymentMethod: {
      type: String,
      enum: {
        values: ['CASH', 'SIMULATED_ONLINE'],
        message: 'Payment method must be CASH or SIMULATED_ONLINE',
      },
      required: [true, 'Payment method is required'],
    },
    transactionReference: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    paymentStatus: {
      type: String,
      enum: {
        values: ['Pending', 'Completed', 'Failed', 'Refunded'],
        message: 'Invalid payment status',
      },
      required: true,
    },
    isSimulated: {
      type: Boolean,
      default: true,
    },
    simulationNote: {
      type: String,
      default: 'Academic simulated transaction — no real card details collected or stored.',
    },
    paymentDate: {
      type: Date,
      default: Date.now,
    },
  },
  {
    versionKey: false,
  }
);

paymentSchema.index({ customerId: 1, paymentDate: -1 });

const Payment = mongoose.model('Payment', paymentSchema);
export default Payment;
