import User from '../models/User.js';
import Room from '../models/Room.js';

export const DEFAULT_ROOMS = [
  {
    roomNumber: '101',
    roomType: 'Standard Queen',
    description:
      'A serene, sunlit queen sanctuary crafted with warm oak millwork, crisp organic percale linens, rainfall shower, and dedicated workspace for effortless business or leisure stays.',
    pricePerNight: 4500,
    capacity: 2,
    amenities: ['High-Speed Wi-Fi', 'Smart 4K TV', 'Rainfall Shower', 'Espresso Maker', 'In-Room Safe', 'Climate Control'],
    images: ['/uploads/rooms/standard-queen.jpg'],
    status: 'Available',
  },
  {
    roomNumber: '201',
    roomType: 'Deluxe King',
    description:
      'Generously proportioned corner king suite with tailored lounge seating, walnut acoustic paneling, deep soaking tub, and panoramic skyline views at dusk.',
    pricePerNight: 7200,
    capacity: 2,
    amenities: ['High-Speed Wi-Fi', 'King Posture Bed', 'Soaking Bathtub', 'Mini Bar', 'City Skyline View', '24/7 Room Service', 'Work Desk'],
    images: ['/uploads/rooms/deluxe-king.jpg'],
    status: 'Available',
  },
  {
    roomNumber: '302',
    roomType: 'Ocean View Twin',
    description:
      'Airy coastal retreat featuring two plush queen beds, private furnished balcony overlooking the water, blackout drapery, and spa-inspired bath amenities.',
    pricePerNight: 8400,
    capacity: 4,
    amenities: ['Private Balcony', 'Ocean View', 'Two Queen Beds', 'High-Speed Wi-Fi', 'Smart 4K TV', 'Beach Towels', 'Breakfast Included'],
    images: ['/uploads/rooms/ocean-view-twin.jpg'],
    status: 'Available',
  },
  {
    roomNumber: '401',
    roomType: 'Executive Suite',
    description:
      'Two-room residential-style suite separating a marble-accented living salon from the private king bedroom, ideal for extended executive stays and VIP hospitality.',
    pricePerNight: 12500,
    capacity: 3,
    amenities: ['Separate Living Room', 'Executive Lounge Access', 'Marble Bath', 'Espresso & Tea Bar', 'Airport Transfer', 'High-Speed Wi-Fi', 'Complimentary Breakfast'],
    images: ['/uploads/rooms/executive-suite.jpg'],
    status: 'Available',
  },
  {
    roomNumber: '402',
    roomType: 'Executive Suite',
    description:
      'Quiet upper-floor executive suite combining warm architectural lighting, dining alcove, ergonomic executive desk, and curated hospitality amenities.',
    pricePerNight: 11800,
    capacity: 3,
    amenities: ['Separate Living Room', 'Ergonomic Desk', 'Rainfall Shower', 'High-Speed Wi-Fi', 'Complimentary Breakfast', 'In-Room Safe'],
    images: ['/uploads/rooms/executive-suite.jpg', '/uploads/rooms/deluxe-king.jpg'],
    status: 'Available',
  },
  {
    roomNumber: '102',
    roomType: 'Standard Queen',
    description:
      'Courtyard-facing standard queen room offering quiet acoustics, plush pillow-top bedding, USB-C bedside charging, and curated bath botanicals.',
    pricePerNight: 4200,
    capacity: 2,
    amenities: ['High-Speed Wi-Fi', 'Smart 4K TV', 'Climate Control', 'Tea & Coffee Station', 'Courtyard View'],
    images: ['/uploads/rooms/standard-queen.jpg'],
    status: 'Available',
  },
];

/**
 * Seeds default Admin (via administrative env config) and initial hotel rooms if absent.
 */
export async function seedInitialData({ quiet = false } = {}) {
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@hotelpro.com').toLowerCase().trim();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@HotelPro2026!';
  const adminName = process.env.ADMIN_NAME || 'HotelPro Administrator';
  const adminPhone = process.env.ADMIN_PHONE || '+919876543210';

  const existingAdminCount = await User.countDocuments({ role: 'ADMIN' });
  if (existingAdminCount === 0) {
    const existingByEmail = await User.findOne({ email: adminEmail });
    if (!existingByEmail) {
      await User.create({
        name: adminName,
        email: adminEmail,
        password: adminPassword,
        phone: adminPhone,
        role: 'ADMIN',
        accountStatus: 'ACTIVE',
      });
      if (!quiet) {
        console.log(`[HotelPro Seed] Admin account created: ${adminEmail}`);
      }
    }
  }

  let roomsCreated = 0;
  const existingRoomCount = await Room.estimatedDocumentCount();
  if (existingRoomCount === 0) {
    for (const roomData of DEFAULT_ROOMS) {
      await Room.create(roomData);
      roomsCreated += 1;
    }
    if (!quiet && roomsCreated > 0) {
      console.log(`[HotelPro Seed] Seeded ${roomsCreated} hotel rooms.`);
    }
  }

  return { adminEmail, roomsCreated };
}
