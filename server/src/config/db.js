import mongoose from 'mongoose';

let memoryServer = null;
let connectionPromise = null;

/**
 * Connects Mongoose to MongoDB with connection caching for Vercel serverless functions.
 * In production or on Vercel, USE_MEMORY_DB is disabled and MONGO_URI (MongoDB Atlas) is required.
 */
export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  const isProdOrVercel =
    process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  const useMemory = !isProdOrVercel && process.env.USE_MEMORY_DB === 'true';
  let uri = process.env.MONGO_URI;

  connectionPromise = (async () => {
    if (useMemory) {
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      memoryServer = await MongoMemoryServer.create();
      uri = memoryServer.getUri();
      console.warn(
        '[HotelPro DB] USE_MEMORY_DB=true is active (local dev only). Running with ephemeral MongoMemoryServer.'
      );
    } else if (!uri) {
      if (isProdOrVercel) {
        throw new Error(
          'MONGO_URI environment variable is required in production (USE_MEMORY_DB is disabled).'
        );
      }
      uri = 'mongodb://127.0.0.1:27017/hotelpro';
    }

    mongoose.set('strictQuery', true);
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
    });
    console.log(
      `[HotelPro DB] Connected to MongoDB (${
        useMemory
          ? 'in-memory'
          : `${mongoose.connection.host}/${mongoose.connection.name}`
      })`
    );
    return mongoose.connection;
  })().catch((err) => {
    connectionPromise = null;
    throw err;
  });

  return connectionPromise;
}

export async function disconnectDB() {
  connectionPromise = null;
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
