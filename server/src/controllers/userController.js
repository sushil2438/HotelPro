import User from '../models/User.js';
import Booking from '../models/Booking.js';
import { AppError } from '../utils/AppError.js';

export async function getAllUsers(req, res, next) {
  try {
    const { q, role = 'CUSTOMER' } = req.query;
    const filter = {};
    if (role && role !== 'ALL') {
      filter.role = role;
    }

    if (q && q.trim()) {
      const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
    }

    const users = await User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .lean();

    const bookingCounts = await Booking.aggregate([
      { $group: { _id: '$customerId', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(bookingCounts.map((b) => [b._id.toString(), b.count]));

    const enriched = users.map((u) => ({
      ...u,
      bookingCount: countMap.get(u._id.toString()) || 0,
    }));

    return res.status(200).json({
      success: true,
      count: enriched.length,
      users: enriched,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getUserById(req, res, next) {
  try {
    const user = await User.findById(req.params.id).select('-password').lean();
    if (!user) {
      return next(new AppError('User not found.', 404));
    }

    const bookings = await Booking.find({ customerId: user._id })
      .populate('roomId', 'roomNumber roomType')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      user,
      bookings,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateUserAccountStatus(req, res, next) {
  try {
    const { accountStatus } = req.body || {};
    if (!['ACTIVE', 'SUSPENDED'].includes(accountStatus)) {
      return next(new AppError('Account status must be ACTIVE or SUSPENDED.', 400));
    }

    if (req.params.id === req.user._id.toString()) {
      return next(new AppError('You cannot suspend your own administrator account.', 400));
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { accountStatus },
      { new: true, runValidators: true }
    )
      .select('-password')
      .lean();

    if (!user) {
      return next(new AppError('User not found.', 404));
    }

    return res.status(200).json({
      success: true,
      message: `Account status updated to ${accountStatus}.`,
      user,
    });
  } catch (err) {
    return next(err);
  }
}
