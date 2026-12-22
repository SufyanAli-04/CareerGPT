import mongoose from 'mongoose';
import { env } from './env';

/**
 * MongoDB connection for both local dev and Vercel serverless.
 *
 * Serverless notes:
 *  - The function instance is frozen between requests and thawed later, often with
 *    dead sockets. So we never trust a cached "connected" flag: the live
 *    `readyState` is the source of truth, and we reconnect when it isn't 1.
 *  - Many requests can hit a cold instance at once. They all share ONE in-flight
 *    connect promise (kept on `globalThis`) instead of each calling mongoose.connect().
 *  - A failed attempt clears the cached promise so the next request retries
 *    instead of re-using a rejected promise forever.
 */

interface MongooseCache {
  promise: Promise<typeof mongoose> | null;
}

const globalWithCache = globalThis as typeof globalThis & { __careergptMongoose?: MongooseCache };
const cache: MongooseCache = (globalWithCache.__careergptMongoose ??= { promise: null });

// Fail fast instead of hanging for 10s when a query is issued without a connection.
mongoose.set('bufferTimeoutMS', 8000);

const READY = 1;
const CONNECTING = 2;

const isLocalUri = (uri: string) => /127\.0\.0\.1|localhost/.test(uri);

const connectDB = async (): Promise<void> => {
  if (!env.MONGO_URI) {
    throw new Error('MONGO_URI is not set. Add it to the environment variables of the deployment.');
  }
  // A localhost URI can never work on Vercel; fail with a clear message there only
  // (it is the normal setup for local development).
  if (process.env.VERCEL && isLocalUri(env.MONGO_URI)) {
    throw new Error('MONGO_URI points to localhost. Set it to your MongoDB Atlas connection string in the deployment environment variables.');
  }

  const state = mongoose.connection.readyState;
  if (state === READY) return;

  // Someone else is already connecting: wait for that attempt.
  if (state === CONNECTING && cache.promise) {
    await cache.promise;
    return;
  }

  // Disconnected, disconnecting, or never connected: (re)connect.
  cache.promise = mongoose
    .connect(env.MONGO_URI, {
      serverSelectionTimeoutMS: 8000,
      connectTimeoutMS: 8000,
      socketTimeoutMS: 45000,
      maxPoolSize: 5,
    })
    .then((m) => {
      console.log(`MongoDB connected: ${m.connection.host}`);
      return m;
    })
    .catch((error: Error) => {
      cache.promise = null; // allow the next request to retry
      console.error('MongoDB connection error:', error.message);
      throw error;
    });

  await cache.promise;
};

export default connectDB;
