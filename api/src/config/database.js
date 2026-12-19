
import mongoose from "mongoose";

import { env } from "./env.js";

let isConnected = false;

export const connectDatabase = async () => {
  if (isConnected && mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  mongoose.set("strictQuery", true);

  try {
    await mongoose.connect(env.MONGODB_URI, {
      dbName: env.DB_NAME,
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
    });

    isConnected = true;

    console.log(`MongoDB connected successfully: ${env.DB_NAME}`);

    return mongoose.connection;
  } catch (error) {
    isConnected = false;

    console.error("MongoDB connection failed:", error.message);

    throw error;
  }
};

export const getDatabase = () => {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    throw new Error("MongoDB database connection is not ready.");
  }

  return mongoose.connection.db;
};

export const getMongoClient = () => {
  if (mongoose.connection.readyState !== 1) {
    throw new Error("MongoDB connection is not ready.");
  }

  return mongoose.connection.getClient();
};

export const disconnectDatabase = async () => {
  if (mongoose.connection.readyState === 0) {
    isConnected = false;
    return;
  }

  await mongoose.disconnect();

  isConnected = false;

  console.log("MongoDB disconnected successfully.");
};

mongoose.connection.on("disconnected", () => {
  isConnected = false;
  console.warn("MongoDB connection lost.");
});

mongoose.connection.on("reconnected", () => {
  isConnected = true;
  console.log("MongoDB reconnected.");
});