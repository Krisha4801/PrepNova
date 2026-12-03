const mongoose = require("mongoose");

// Cache connection across warm Vercel serverless invocations.
let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = {
    conn: null,
    promise: null
  };
}

const connectDB = async () => {
  const MONGO_URI = process.env.MONGO_URI;

  // Never silently use localhost in production.
  if (!MONGO_URI) {
    throw new Error(
      "MONGO_URI environment variable is not configured"
    );
  }

  // Reuse an established connection.
  if (
    cached.conn &&
    mongoose.connection.readyState === 1
  ) {
    return cached.conn;
  }

  // Reset stale cache after a disconnection.
  if (
    mongoose.connection.readyState === 0 ||
    mongoose.connection.readyState === 3
  ) {
    cached.conn = null;
    cached.promise = null;
  }

  // Create only one connection attempt per warm instance.
  if (!cached.promise) {
    cached.promise = mongoose.connect(MONGO_URI, {
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 5,
      minPoolSize: 0
    })
      .then(() => {
        console.log("[Database] MongoDB Atlas connected");

        cached.conn = mongoose.connection;
        return cached.conn;
      })
      .catch((error) => {
        cached.promise = null;
        cached.conn = null;

        console.error("[Database] Connection failed:", {
          name: error.name,
          message: error.message,
          code: error.code
        });

        throw error;
      });
  }

  return await cached.promise;
};

module.exports = connectDB;