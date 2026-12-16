import 'dotenv/config';
import { connectDB } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { seedInitialData } from '../src/utils/seedData.js';

const app = createApp();
let initPromise = null;

async function ensureInitialized() {
  if (!initPromise) {
    initPromise = (async () => {
      await connectDB();
      await seedInitialData({ quiet: true });
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

/**
 * Vercel Serverless Function entry point for the Express backend.
 * Ensures MongoDB Atlas connection and initial seed data are ready before handling requests.
 */
export default async function handler(req, res) {
  try {
    await ensureInitialized();
    return app(req, res);
  } catch (err) {
    console.error('[HotelPro Vercel Handler Error]', err);
    return res.status(500).json({
      success: false,
      message: 'Database initialization failed. Check MONGO_URI and Atlas network access.',
    });
  }
}
