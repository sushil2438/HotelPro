import 'dotenv/config';
import { connectDB, disconnectDB } from '../config/db.js';
import { seedInitialData } from './seedData.js';

async function run() {
  try {
    await connectDB();
    await seedInitialData();
    console.log('[HotelPro Seed] Database seed completed successfully.');
  } catch (err) {
    console.error('[HotelPro Seed] Failed:', err);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

run();
