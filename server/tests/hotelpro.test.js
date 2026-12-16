import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createApp } from '../src/app.js';
import vercelHandler from '../api/index.js';
import User from '../src/models/User.js';
import Room from '../src/models/Room.js';
import Booking from '../src/models/Booking.js';
import Payment from '../src/models/Payment.js';
import { seedInitialData } from '../src/utils/seedData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const createdUploadFiles = [];

let mongoServer;
let app;

function futureISO(daysFromNow) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysFromNow);
  return d.toISOString().slice(0, 10);
}

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-secret-hotelpro-suite';
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();
});

afterAll(async () => {
  for (const relPath of createdUploadFiles) {
    const abs = path.resolve(__dirname, '..', relPath.replace(/^\//, ''));
    if (fs.existsSync(abs)) {
      fs.unlinkSync(abs);
    }
  }
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Room.deleteMany({}),
    Booking.deleteMany({}),
    Payment.deleteMany({}),
  ]);
  await seedInitialData({ quiet: true });
});

describe('HotelPro End-to-End API & Security Suite', () => {
  it('returns operational health status and 404 for unknown API routes', async () => {
    const health = await request(app).get('/api/health').expect(200);
    expect(health.body.success).toBe(true);
    expect(health.body.status).toBe('ok');
    expect(health.body.database).toBe('connected');

    const unknownApi = await request(app).get('/api/does-not-exist').expect(404);
    expect(unknownApi.body.success).toBe(false);
  });

  it('enforces public registration restrictions, password hashing, and duplicate email checks', async () => {
    // Reject attempt to register as ADMIN publicly
    const adminAttempt = await request(app).post('/api/auth/register').send({
      name: 'Mallory Hacker',
      email: 'mallory@example.com',
      phone: '+919876543211',
      password: 'Password@123',
      confirmPassword: 'Password@123',
      userType: 'ADMIN',
      role: 'ADMIN',
    });
    expect(adminAttempt.status).toBe(403);

    // Reject weak password
    const weakPw = await request(app).post('/api/auth/register').send({
      name: 'Alice Guest',
      email: 'alice@example.com',
      phone: '+919876543212',
      password: 'weak',
      confirmPassword: 'weak',
    });
    expect(weakPw.status).toBe(400);

    // Valid customer registration
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Alice Guest',
      email: 'alice@example.com',
      phone: '+919876543212',
      password: 'Password@123',
      confirmPassword: 'Password@123',
      userType: 'CUSTOMER',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.user.role).toBe('CUSTOMER');
    expect(regRes.body.user.password).toBeUndefined();
    expect(regRes.headers['set-cookie'][0]).toContain('HttpOnly');

    // Password is stored hashed in MongoDB
    const dbUser = await User.findOne({ email: 'alice@example.com' }).select('+password');
    expect(dbUser.password).not.toBe('Password@123');
    expect(dbUser.password.startsWith('$2')).toBe(true);

    // Duplicate email rejected
    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Alice Clone',
      email: 'alice@example.com',
      phone: '+919876543213',
      password: 'Password@123',
      confirmPassword: 'Password@123',
    });
    expect(dupRes.status).toBe(409);
  });

  it('prevents unauthenticated and customer access to admin endpoints', async () => {
    // Unauthenticated
    const unauthAdmin = await request(app).get('/api/users');
    expect(unauthAdmin.status).toBe(401);

    const custAgent = request.agent(app);
    await custAgent.post('/api/auth/register').send({
      name: 'Bob Customer',
      email: 'bob@example.com',
      phone: '+919876543214',
      password: 'Password@123',
      confirmPassword: 'Password@123',
    });

    const custToAdminUsers = await custAgent.get('/api/users');
    expect(custToAdminUsers.status).toBe(403);

    const custToAdminStats = await custAgent.get('/api/dashboard/stats');
    expect(custToAdminStats.status).toBe(403);

    const custToAdminPortal = await custAgent.post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'Password@123',
      portal: 'ADMIN',
    });
    expect(custToAdminPortal.status).toBe(403);
  });

  it('performs date-based room availability checks, prevents overlaps, and blocks price manipulation', async () => {
    const alice = request.agent(app);
    await alice.post('/api/auth/register').send({
      name: 'Alice Traveler',
      email: 'alice2@example.com',
      phone: '+919876543215',
      password: 'Password@123',
      confirmPassword: 'Password@123',
    });

    const bob = request.agent(app);
    await bob.post('/api/auth/register').send({
      name: 'Bob Traveler',
      email: 'bob2@example.com',
      phone: '+919876543216',
      password: 'Password@123',
      confirmPassword: 'Password@123',
    });

    const room = await Room.findOne({ roomNumber: '101' });
    const checkIn = futureISO(5);
    const checkOut = futureISO(8); // 3 nights

    // Step 4: Check availability
    const availBefore = await alice
      .get(`/api/rooms/available?checkIn=${checkIn}&checkOut=${checkOut}`)
      .expect(200);
    expect(availBefore.body.rooms.some((r) => r.roomNumber === '101')).toBe(true);
    expect(availBefore.body.numberOfNights).toBe(3);

    // Step 7-9: Create booking, attempting to tamper with totalAmount from client
    const bookingRes = await alice.post('/api/bookings').send({
      roomId: room._id,
      checkIn,
      checkOut,
      totalAmount: 1, // Attempted price manipulation!
      numberOfNights: 1,
    });
    expect(bookingRes.status).toBe(201);
    expect(bookingRes.body.booking.totalAmount).toBe(room.pricePerNight * 3);
    expect(bookingRes.body.booking.numberOfNights).toBe(3);
    expect(bookingRes.body.booking.bookingStatus).toBe('Pending Payment');

    // Step 10: Simulated online payment decline -> retry -> success
    const declinedPay = await alice.post('/api/payments').send({
      bookingId: bookingRes.body.booking._id,
      paymentMethod: 'SIMULATED_ONLINE',
      simulateOutcome: 'FAIL',
    });
    expect(declinedPay.status).toBe(402);
    expect(declinedPay.body.payment.paymentStatus).toBe('Failed');

    const payRes = await alice.post('/api/payments').send({
      bookingId: bookingRes.body.booking._id,
      paymentMethod: 'SIMULATED_ONLINE',
      simulateOutcome: 'SUCCESS',
    });
    expect(payRes.status).toBe(201);
    expect(payRes.body.booking.bookingStatus).toBe('Confirmed');
    expect(payRes.body.booking.paymentStatus).toBe('Paid');
    expect(payRes.body.payment.transactionReference).toMatch(/^SIM-/);

    // Overlapping date query must exclude Room 101
    const availDuringOverlap = await bob
      .get(`/api/rooms/available?checkIn=${futureISO(6)}&checkOut=${futureISO(9)}`)
      .expect(200);
    expect(availDuringOverlap.body.rooms.some((r) => r.roomNumber === '101')).toBe(false);

    // Attempt direct double-booking must fail with 409
    const doubleBook = await bob.post('/api/bookings').send({
      roomId: room._id,
      checkIn: futureISO(6),
      checkOut: futureISO(7),
    });
    expect(doubleBook.status).toBe(409);

    // Same-day turnover (checking in on Alice's checkOut date) MUST be allowed
    const turnoverAvail = await bob
      .get(`/api/rooms/available?checkIn=${checkOut}&checkOut=${futureISO(10)}`)
      .expect(200);
    expect(turnoverAvail.body.rooms.some((r) => r.roomNumber === '101')).toBe(true);

    // Bob cannot view or cancel Alice's booking
    const bobViewAlice = await bob.get(`/api/bookings/${bookingRes.body.booking._id}`);
    expect(bobViewAlice.status).toBe(403);

    const bobCancelAlice = await bob.patch(`/api/bookings/${bookingRes.body.booking._id}/cancel`);
    expect(bobCancelAlice.status).toBe(403);

    // Alice cancels her booking -> payment refunded and room freed
    const cancelRes = await alice
      .patch(`/api/bookings/${bookingRes.body.booking._id}/cancel`)
      .send({ reason: 'Schedule changed' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.bookingStatus).toBe('Cancelled');
    expect(cancelRes.body.booking.paymentStatus).toBe('Refunded');

    // Re-cancelling cancelled booking must fail
    const cancelAgain = await alice.patch(
      `/api/bookings/${bookingRes.body.booking._id}/cancel`
    );
    expect(cancelAgain.status).toBe(400);

    // Room 101 is now available again for those dates!
    const availAfterCancel = await bob
      .get(`/api/rooms/available?checkIn=${checkIn}&checkOut=${checkOut}`)
      .expect(200);
    expect(availAfterCancel.body.rooms.some((r) => r.roomNumber === '101')).toBe(true);
  });

  it('supports cash payment workflow and admin room management with active reservation delete protection', async () => {
    const adminAgent = request.agent(app);
    const adminLogin = await adminAgent.post('/api/auth/login').send({
      email: process.env.ADMIN_EMAIL || 'admin@hotelpro.com',
      password: process.env.ADMIN_PASSWORD || 'Admin@HotelPro2026!',
      portal: 'ADMIN',
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.role).toBe('ADMIN');

    // Admin adds a new room with multipart image upload
    const sampleImg = path.resolve(__dirname, '../uploads/rooms/deluxe-king.jpg');
    const createRoomRes = await adminAgent
      .post('/api/rooms')
      .field('roomNumber', '505')
      .field('roomType', 'Royal Penthouse')
      .field('description', 'Top-floor penthouse suite with private terrace and panoramic views.')
      .field('pricePerNight', '18500')
      .field('capacity', '4')
      .field('amenities', 'Private Terrace,Butler Service,Jacuzzi')
      .field('status', 'Available')
      .attach('images', sampleImg);

    expect(createRoomRes.status).toBe(201);
    const createdRoomId = createRoomRes.body.room._id;
    createdUploadFiles.push(...(createRoomRes.body.room.images || []));

    // Customer books that room with CASH
    const custAgent = request.agent(app);
    await custAgent.post('/api/auth/register').send({
      name: 'Priya Sharma',
      email: 'priya@example.com',
      phone: '+919811122233',
      password: 'Password@123',
      confirmPassword: 'Password@123',
    });

    const bookRes = await custAgent.post('/api/bookings').send({
      roomId: createdRoomId,
      checkIn: futureISO(10),
      checkOut: futureISO(12),
    });
    expect(bookRes.status).toBe(201);

    const cashPay = await custAgent.post('/api/payments').send({
      bookingId: bookRes.body.booking._id,
      paymentMethod: 'CASH',
    });
    expect(cashPay.status).toBe(201);
    expect(cashPay.body.booking.bookingStatus).toBe('Confirmed');
    expect(cashPay.body.booking.paymentStatus).toBe('Cash on Arrival');

    // Admin CANNOT delete room while it has an active Confirmed reservation
    const blockedDelete = await adminAgent.delete(`/api/rooms/${createdRoomId}`);
    expect(blockedDelete.status).toBe(409);

    // Admin views all users without password exposure
    const usersRes = await adminAgent.get('/api/users').expect(200);
    expect(usersRes.body.users.length).toBeGreaterThan(0);
    for (const u of usersRes.body.users) {
      expect(u.password).toBeUndefined();
    }

    // Admin marks booking completed -> can then delete room if desired
    await adminAgent
      .patch(`/api/bookings/${bookRes.body.booking._id}/status`)
      .send({ bookingStatus: 'Completed' })
      .expect(200);

    // Customer profile update works without elevating role
    const profRes = await custAgent.patch('/api/auth/profile').send({
      name: 'Priya S.',
      phone: '+919811199999',
    });
    expect(profRes.status).toBe(200);
    expect(profRes.body.user.name).toBe('Priya S.');
    expect(profRes.body.user.role).toBe('CUSTOMER');

    // Admin prevents re-confirming a cancelled booking if dates are now booked by another guest
    const room201 = await Room.findOne({ roomNumber: '201' });
    const b1 = await custAgent
      .post('/api/bookings')
      .send({ roomId: room201._id, checkIn: futureISO(15), checkOut: futureISO(17) })
      .expect(201);
    await custAgent.patch(`/api/bookings/${b1.body.booking._id}/cancel`).expect(200);
    await custAgent
      .post('/api/bookings')
      .send({ roomId: room201._id, checkIn: futureISO(15), checkOut: futureISO(17) })
      .expect(201);

    const reconfirmBlocked = await adminAgent
      .patch(`/api/bookings/${b1.body.booking._id}/status`)
      .send({ bookingStatus: 'Confirmed' });
    expect(reconfirmBlocked.status).toBe(409);

    const allowedDelete = await adminAgent.delete(`/api/rooms/${createdRoomId}`);
    expect(allowedDelete.status).toBe(200);
  });

  it('serves API routes via the Vercel serverless handler (server/api/index.js) with cross-origin CORS & cookie flags', async () => {
    const prevClientUrl = process.env.CLIENT_URL;
    const prevVercel = process.env.VERCEL;
    process.env.CLIENT_URL = 'https://hotelpro-client.vercel.app';
    process.env.VERCEL = '1';

    try {
      const healthRes = await request(vercelHandler)
        .get('/api/health')
        .set('Origin', 'https://hotelpro-client.vercel.app')
        .expect(200);
      expect(healthRes.body.database).toBe('connected');
      expect(healthRes.headers['access-control-allow-origin']).toBe(
        'https://hotelpro-client.vercel.app'
      );
      expect(healthRes.headers['access-control-allow-credentials']).toBe('true');

      const rootRes = await request(vercelHandler).get('/').expect(200);
      expect(rootRes.body.service).toBe('HotelPro API');

      const loginRes = await request(vercelHandler)
        .post('/api/auth/login')
        .set('Origin', 'https://hotelpro-client.vercel.app')
        .send({
          email: process.env.ADMIN_EMAIL || 'admin@hotelpro.com',
          password: process.env.ADMIN_PASSWORD || 'Admin@HotelPro2026!',
          portal: 'ADMIN',
        })
        .expect(200);
      expect(loginRes.body.token).toBeTruthy();
      expect(loginRes.headers['set-cookie'][0]).toContain('SameSite=None');
      expect(loginRes.headers['set-cookie'][0]).toContain('Secure');
      expect(loginRes.headers['set-cookie'][0]).toContain('HttpOnly');
    } finally {
      process.env.CLIENT_URL = prevClientUrl;
      if (prevVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = prevVercel;
    }
  });
});
