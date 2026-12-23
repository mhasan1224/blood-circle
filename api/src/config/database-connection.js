const assertMongoose = (mongoose) => {
  if (!mongoose || typeof mongoose.connect !== "function") {
    throw new TypeError("A mongoose instance is required.");
  }
};

export const createDatabaseConnectionManager = ({
  mongoose,
  mongoUri,
  dbName,
  serverSelectionTimeoutMS = 10_000,
  connectTimeoutMS = 10_000,
  logger = console,
}) => {
  assertMongoose(mongoose);

  if (typeof mongoUri !== "string" || mongoUri.trim().length === 0) {
    throw new TypeError("MongoDB connection URI is required.");
  }

  if (typeof dbName !== "string" || dbName.trim().length === 0) {
    throw new TypeError("MongoDB database name is required.");
  }

  let isConnected = false;
  let connectionPromise = null;

  const connect = () => {
    if (mongoose.connection.readyState === 1) {
      isConnected = true;
      return Promise.resolve(mongoose.connection);
    }

    if (connectionPromise) {
      return connectionPromise;
    }

    mongoose.set("strictQuery", true);

    const pendingConnection = Promise.resolve()
      .then(() =>
        mongoose.connect(mongoUri, {
          dbName,
          serverSelectionTimeoutMS,
          connectTimeoutMS,
        }),
      )
      .then(() => {
        isConnected = true;
        logger.log(`MongoDB connected successfully: ${dbName}`);
        return mongoose.connection;
      })
      .catch((error) => {
        isConnected = false;
        logger.error("MongoDB connection failed:", error.message);
        throw error;
      })
      .finally(() => {
        if (connectionPromise === pendingConnection) {
          connectionPromise = null;
        }
      });

    connectionPromise = pendingConnection;

    return pendingConnection;
  };

  const getDatabase = () => {
    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
      throw new Error("MongoDB database connection is not ready.");
    }

    return mongoose.connection.db;
  };

  const getMongoClient = () => {
    if (mongoose.connection.readyState !== 1) {
      throw new Error("MongoDB connection is not ready.");
    }

    return mongoose.connection.getClient();
  };

  const disconnect = async () => {
    if (mongoose.connection.readyState === 0) {
      isConnected = false;
      connectionPromise = null;
      return;
    }

    await mongoose.disconnect();

    isConnected = false;
    connectionPromise = null;

    logger.log("MongoDB disconnected successfully.");
  };

  const markConnected = () => {
    isConnected = true;
  };

  const markDisconnected = () => {
    isConnected = false;
    connectionPromise = null;
  };

  return {
    connect,
    disconnect,
    getDatabase,
    getMongoClient,
    markConnected,
    markDisconnected,
    get isConnected() {
      return isConnected;
    },
  };
};
