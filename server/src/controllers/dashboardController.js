import Room from '../models/Room.js';
import Booking from '../models/Booking.js';
import User from '../models/User.js';
import Payment from '../models/Payment.js';

export async function getDashboardStats(_req, res, next) {
  try {
    const [
      totalRooms,
      availableRooms,
      totalCustomers,
      bookingStatusAgg,
      revenueAgg,
    ] = await Promise.all([
      Room.countDocuments(),
      Room.countDocuments({ status: 'Available' }),
      User.countDocuments({ role: 'CUSTOMER' }),
      Booking.aggregate([
        { $group: { _id: '$bookingStatus', count: { $sum: 1 } } },
      ]),
      Payment.aggregate([
        { $match: { paymentStatus: 'Completed' } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
    ]);

    const statusCounts = {
      'Pending Payment': 0,
      Confirmed: 0,
      Cancelled: 0,
      Completed: 0,
    };
    let totalBookings = 0;
    for (const item of bookingStatusAgg) {
      statusCounts[item._id] = item.count;
      totalBookings += item.count;
    }

    return res.status(200).json({
      success: true,
      stats: {
        totalRooms,
        availableRooms,
        totalCustomers,
        totalBookings,
        confirmedBookings: statusCounts.Confirmed,
        pendingPayments: statusCounts['Pending Payment'],
        cancelledBookings: statusCounts.Cancelled,
        completedBookings: statusCounts.Completed,
        simulatedRevenueCollected: revenueAgg[0]?.total || 0,
      },
    });
  } catch (err) {
    return next(err);
  }
}
