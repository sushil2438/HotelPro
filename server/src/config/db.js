import mongoose from 'mongoose';

let memoryServer = null;

/**
 * Connects Mongoose to MongoDB.
 * Uses process.env.MONGO_URI by default, or falls back to an in-memory MongoDB instance
 * ONLY when USE_MEMORY_DB=true is explicitly configured for local evaluation without mongod.
 */
export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const useMemory = process.env.USE_MEMORY_DB === 'true';
  let uri = process.env.MONGO_URI;

  if (useMemory) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    console.warn(
      '[HotelPro DB] USE_MEMORY_DB=true is active. Running with ephemeral MongoMemoryServer.'
    );
  } else if (!uri) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('MONGO_URI environment variable is required in production.');
    }
    uri = 'mongodb://127.0.0.1:27017/hotelpro';
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  console.log(
    `[HotelPro DB] Connected to MongoDB (${
      useMemory
        ? 'in-memory'
        : `${mongoose.connection.host}/${mongoose.connection.name}`
    })`
  );
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
