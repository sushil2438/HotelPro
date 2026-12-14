import mongoose from 'mongoose';

const roomSchema = new mongoose.Schema(
  {
    roomNumber: {
      type: String,
      required: [true, 'Room number is required'],
      unique: true,
      trim: true,
      maxlength: [20, 'Room number cannot exceed 20 characters'],
    },
    roomType: {
      type: String,
      required: [true, 'Room type is required'],
      trim: true,
      maxlength: [80, 'Room type cannot exceed 80 characters'],
    },
    description: {
      type: String,
      required: [true, 'Room description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    pricePerNight: {
      type: Number,
      required: [true, 'Price per night is required'],
      min: [1, 'Price per night must be at least 1'],
    },
    capacity: {
      type: Number,
      required: [true, 'Maximum capacity is required'],
      min: [1, 'Capacity must be at least 1 guest'],
      max: [12, 'Capacity cannot exceed 12 guests'],
    },
    amenities: {
      type: [String],
      default: [],
      set: (list) =>
        Array.isArray(list)
          ? [...new Set(list.map((item) => String(item).trim()).filter(Boolean))]
          : [],
    },
    images: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: {
        values: ['Available', 'Maintenance', 'Occupied'],
        message: 'Status must be Available, Maintenance, or Occupied',
      },
      default: 'Available',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

roomSchema.index({ status: 1, roomType: 1 });
roomSchema.index({ pricePerNight: 1, capacity: 1 });

const Room = mongoose.model('Room', roomSchema);
export default Room;
