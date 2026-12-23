
import mongoose from "mongoose";

import { env } from "./env.js";
import { createDatabaseConnectionManager } from "./database-connection.js";

const database = createDatabaseConnectionManager({
  mongoose,
  mongoUri: env.MONGODB_URI,
  dbName: env.DB_NAME,
});

export const connectDatabase = database.connect;
export const getDatabase = database.getDatabase;
export const getMongoClient = database.getMongoClient;
export const disconnectDatabase = database.disconnect;

mongoose.connection.on("disconnected", () => {
  database.markDisconnected();
  console.warn("MongoDB connection lost.");
});

mongoose.connection.on("reconnected", () => {
  database.markConnected();
  console.log("MongoDB reconnected.");
});
