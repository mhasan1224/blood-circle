import { env } from "./config/env.js";
import {
  connectDatabase,
  disconnectDatabase,
} from "./config/database.js";
import { configureServerTimeouts } from "./config/server-timeouts.js";

let server;
let isShuttingDown = false;

const startServer = async () => {
  try {
    await connectDatabase();

    // Load the application after MongoDB is connected.
    const { default: app } = await import("./app.js");

    server = app.listen(env.PORT, () => {
      console.log(`Blood Circle API is running on port ${env.PORT}`);
      console.log(`Environment: ${env.NODE_ENV}`);
      console.log(`Health check: ${env.SERVER_URL}/api/health`);
    });

    configureServerTimeouts(server);

    server.on("error", (error) => {
      console.error("Server error:", error.message);
      process.exitCode = 1;
    });
  } catch (error) {
    console.error("Application startup failed:", error.message);

    try {
      await disconnectDatabase();
    } catch (disconnectError) {
      console.error("Database shutdown error:", disconnectError.message);
    }

    process.exitCode = 1;
  }
};

const shutdown = async (signal) => {
  if (isShuttingDown) return;

  isShuttingDown = true;

  console.log(`${signal} received. Shutting down gracefully...`);

  if (server) {
    await new Promise((resolve) => {
      server.close((error) => {
        if (error) {
          console.error("Server shutdown error:", error.message);
          process.exitCode = 1;
        }

        resolve();
      });
    });
  }

  try {
    await disconnectDatabase();
  } catch (error) {
    console.error("Database shutdown error:", error.message);
    process.exitCode = 1;
  }
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

startServer();