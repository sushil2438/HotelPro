import 'dotenv/config';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { seedInitialData } from './utils/seedData.js';

const PORT = Number(process.env.PORT) || 5000;
const HOST = '0.0.0.0';

async function startServer() {
  try {
    await connectDB();
    // Ensure initial admin & sample rooms exist when database starts fresh
    await seedInitialData();

    const app = createApp();
    app.listen(PORT, HOST, () => {
      console.log(`[HotelPro API] Server listening on http://${HOST}:${PORT}`);
    });
  } catch (err) {
    console.error('[HotelPro API] Failed to start server:', err);
    process.exit(1);
  }
}

startServer();
