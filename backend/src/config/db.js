import mongoose from 'mongoose';

const globalCache = globalThis;
if (!globalCache.__smartdukaanMongoose) {
  globalCache.__smartdukaanMongoose = { conn: null, promise: null };
}

export function getMongoUri(overrideUri) {
  return (
    overrideUri ||
    process.env.MONGODB_URI ||
    process.env.MONGO_URI ||
    (process.env.VERCEL ? '' : 'mongodb://127.0.0.1:27017/smartdukaan')
  );
}

export async function connectDB(uri) {
  const mongoUri = getMongoUri(uri);
  if (!mongoUri) {
    throw new Error('MONGODB_URI is not configured in environment variables.');
  }

  const cached = globalCache.__smartdukaanMongoose;
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    mongoose.set('strictQuery', true);
    cached.promise = mongoose
      .connect(mongoUri, { serverSelectionTimeoutMS: 8000 })
      .then((m) => m.connection)
      .catch((err) => {
        cached.promise = null;
        throw err;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}
