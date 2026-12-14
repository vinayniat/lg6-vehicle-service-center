// Role 1 (Muthangi Sidhartha - 252U1R9102): MongoDB Connection Setup
const mongoose = require('mongoose');

let cachedPromise = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  try {
    if (!cachedPromise) {
      cachedPromise = mongoose.connect(process.env.MONGO_URI).then((conn) => {
        console.log(`MongoDB Connected: ${conn.connection.host}`);
        return conn;
      });
    }

    await cachedPromise;
    return mongoose.connection;
  } catch (error) {
    cachedPromise = null;
    console.error(`MongoDB Connection Error: ${error.message}`);
    if (!process.env.VERCEL) {
      process.exit(1);
    }
    throw error;
  }
};

module.exports = connectDB;
