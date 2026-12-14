import Room from '../models/Room.js';
import Booking from '../models/Booking.js';
import { AppError } from '../utils/AppError.js';
import { validateStayDates } from '../utils/dates.js';
import {
  BLOCKING_BOOKING_STATUSES,
  findOverlappingBookingIds,
} from '../utils/availability.js';
import {
  cleanupUploadedFiles,
  persistUploadedImages,
} from '../middleware/upload.js';

function parseAmenities(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((item) => String(item).trim()).filter(Boolean);
        }
      } catch {
        // Fallback to comma split below
      }
    }
    return trimmed
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function parseImageUrls(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((item) => String(item).trim()).filter(Boolean);
        }
      } catch {
        // ignore
      }
    }
    return trimmed
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

export async function getAllRooms(req, res, next) {
  try {
    const { roomType, status, capacity, minPrice, maxPrice, q } = req.query;
    const filter = {};

    if (roomType && roomType !== 'ALL') {
      filter.roomType = roomType;
    }
    if (status && status !== 'ALL') {
      filter.status = status;
    }
    if (capacity) {
      const cap = Number(capacity);
      if (!Number.isNaN(cap) && cap > 0) {
        filter.capacity = { $gte: cap };
      }
    }
    if (minPrice || maxPrice) {
      filter.pricePerNight = {};
      if (minPrice && !Number.isNaN(Number(minPrice))) {
        filter.pricePerNight.$gte = Number(minPrice);
      }
      if (maxPrice && !Number.isNaN(Number(maxPrice))) {
        filter.pricePerNight.$lte = Number(maxPrice);
      }
    }
    if (q && q.trim()) {
      const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ roomNumber: regex }, { roomType: regex }, { description: regex }];
    }

    const rooms = await Room.find(filter).sort({ roomNumber: 1 }).lean();
    return res.status(200).json({
      success: true,
      count: rooms.length,
      rooms,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getAvailableRooms(req, res, next) {
  try {
    const { checkIn, checkOut, capacity, roomType } = req.query;
    const { checkIn: checkInDate, checkOut: checkOutDate, numberOfNights } =
      validateStayDates(checkIn, checkOut);

    const overlappingRoomIds = await findOverlappingBookingIds(checkInDate, checkOutDate);

    const filter = {
      status: 'Available',
      _id: { $nin: overlappingRoomIds },
    };

    if (capacity && !Number.isNaN(Number(capacity)) && Number(capacity) > 0) {
      filter.capacity = { $gte: Number(capacity) };
    }
    if (roomType && roomType !== 'ALL') {
      filter.roomType = roomType;
    }

    const availableRooms = await Room.find(filter).sort({ pricePerNight: 1 }).lean();

    const roomsWithQuote = availableRooms.map((room) => ({
      ...room,
      numberOfNights,
      estimatedTotal: room.pricePerNight * numberOfNights,
    }));

    return res.status(200).json({
      success: true,
      checkIn: checkInDate.toISOString().slice(0, 10),
      checkOut: checkOutDate.toISOString().slice(0, 10),
      numberOfNights,
      count: roomsWithQuote.length,
      rooms: roomsWithQuote,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getRoomById(req, res, next) {
  try {
    const room = await Room.findById(req.params.id).lean();
    if (!room) {
      return next(new AppError('Room not found.', 404));
    }
    return res.status(200).json({
      success: true,
      room,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createRoom(req, res, next) {
  let uploadedCloudinaryIds = [];
  try {
    const {
      roomNumber,
      roomType,
      description,
      pricePerNight,
      capacity,
      amenities,
      status = 'Available',
      imageUrls,
    } = req.body || {};

    const providedUrls = parseImageUrls(imageUrls);
    if ((req.files || []).length === 0 && providedUrls.length === 0) {
      await cleanupUploadedFiles(req.files);
      return next(new AppError('Please upload at least one room image.', 400));
    }

    const parsedPrice = Number(pricePerNight);
    const parsedCapacity = Number(capacity);

    if (Number.isNaN(parsedPrice) || parsedPrice < 1) {
      await cleanupUploadedFiles(req.files);
      return next(new AppError('Price per night must be a positive number.', 400));
    }
    if (Number.isNaN(parsedCapacity) || parsedCapacity < 1 || parsedCapacity > 12) {
      await cleanupUploadedFiles(req.files);
      return next(new AppError('Maximum capacity must be between 1 and 12 guests.', 400));
    }

    const persisted = await persistUploadedImages(req.files);
    uploadedCloudinaryIds = persisted.uploadedCloudinaryIds;
    const images = [...persisted.urls, ...providedUrls];

    const room = await Room.create({
      roomNumber: String(roomNumber || '').trim(),
      roomType: String(roomType || '').trim(),
      description: String(description || '').trim(),
      pricePerNight: parsedPrice,
      capacity: parsedCapacity,
      amenities: parseAmenities(amenities),
      images,
      status,
    });

    return res.status(201).json({
      success: true,
      message: `Room ${room.roomNumber} (${room.roomType}) added successfully.`,
      room,
    });
  } catch (err) {
    await cleanupUploadedFiles(req.files, uploadedCloudinaryIds);
    return next(err);
  }
}

export async function updateRoom(req, res, next) {
  let uploadedCloudinaryIds = [];
  try {
    const room = await Room.findById(req.params.id);
    if (!room) {
      await cleanupUploadedFiles(req.files);
      return next(new AppError('Room not found.', 404));
    }

    const {
      roomNumber,
      roomType,
      description,
      pricePerNight,
      capacity,
      amenities,
      status,
      existingImages,
    } = req.body || {};

    if (roomNumber !== undefined) room.roomNumber = String(roomNumber).trim();
    if (roomType !== undefined) room.roomType = String(roomType).trim();
    if (description !== undefined) room.description = String(description).trim();
    if (pricePerNight !== undefined) {
      const parsedPrice = Number(pricePerNight);
      if (Number.isNaN(parsedPrice) || parsedPrice < 1) {
        await cleanupUploadedFiles(req.files);
        return next(new AppError('Price per night must be a positive number.', 400));
      }
      room.pricePerNight = parsedPrice;
    }
    if (capacity !== undefined) {
      const parsedCapacity = Number(capacity);
      if (Number.isNaN(parsedCapacity) || parsedCapacity < 1 || parsedCapacity > 12) {
        await cleanupUploadedFiles(req.files);
        return next(new AppError('Maximum capacity must be between 1 and 12 guests.', 400));
      }
      room.capacity = parsedCapacity;
    }
    if (amenities !== undefined) {
      room.amenities = parseAmenities(amenities);
    }
    if (status !== undefined) {
      room.status = status;
    }

    if (existingImages !== undefined || (req.files || []).length > 0) {
      const retained = existingImages !== undefined ? parseImageUrls(existingImages) : room.images;
      if (retained.length === 0 && (req.files || []).length === 0) {
        await cleanupUploadedFiles(req.files);
        return next(new AppError('A room must have at least one image.', 400));
      }
      const persisted = await persistUploadedImages(req.files);
      uploadedCloudinaryIds = persisted.uploadedCloudinaryIds;
      room.images = [...retained, ...persisted.urls];
    }

    await room.save();

    return res.status(200).json({
      success: true,
      message: `Room ${room.roomNumber} updated successfully.`,
      room,
    });
  } catch (err) {
    await cleanupUploadedFiles(req.files, uploadedCloudinaryIds);
    return next(err);
  }
}

export async function deleteRoom(req, res, next) {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) {
      return next(new AppError('Room not found.', 404));
    }

    const activeReservations = await Booking.countDocuments({
      roomId: room._id,
      bookingStatus: { $in: BLOCKING_BOOKING_STATUSES },
    });

    if (activeReservations > 0) {
      return next(
        new AppError(
          `Cannot delete Room ${room.roomNumber} because it has ${activeReservations} active or pending reservation(s).`,
          409
        )
      );
    }

    await Room.findByIdAndDelete(room._id);

    return res.status(200).json({
      success: true,
      message: `Room ${room.roomNumber} deleted successfully.`,
    });
  } catch (err) {
    return next(err);
  }
}
