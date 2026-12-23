import cors from "cors";
import express from "express";

import { env } from "./config/env.js";

import { requestIdMiddleware } from "./middleware/request-id.middleware.js";
import { notFoundMiddleware } from "./middleware/not-found.middleware.js";
import { errorMiddleware } from "./middleware/error.middleware.js";

import healthRouter from "./modules/health/routes/health.routes.js";
import analyticsRouter from "./modules/analytics/routes/analytics.routes.js";
import fundingsRouter from "./modules/fundings/routes/fundings.routes.js";
import usersRouter from "./modules/users/routes/users.routes.js";
import uploadsRouter from "./modules/uploads/routes/uploads.routes.js";
import donationRequestsRouter from "./modules/donation-requests/routes/donation-requests.routes.js";
import aiRouter from "./modules/ai/routes/ai.routes.js";

export const configureApplication = (app, { authHandler }) => {
  if (!app || typeof app.use !== "function") {
    throw new TypeError("An Express application instance is required.");
  }

  if (typeof authHandler !== "function") {
    throw new TypeError("An auth handler function is required.");
  }

  // Request tracking
  app.use(requestIdMiddleware);

  // CORS configuration
  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
      methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: [
        "Content-Type",
        "Authorization",
        "X-Request-ID",
      ],
      exposedHeaders: ["X-Request-ID"],
      optionsSuccessStatus: 204,
    }),
  );

  // Better Auth must run before body parsing.
  app.all("/api/auth/{*any}", authHandler);

  // Stripe signatures must be checked against the untouched request body.
  app.use("/api/fundings", fundingsRouter);

  // Global request parsing for application APIs
  app.use(express.json({ limit: "1mb" }));

  // Application routes
  app.use("/api/health", healthRouter);
  app.use("/api/analytics", analyticsRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/uploads", uploadsRouter);
  app.use("/api/donation-requests", donationRequestsRouter);
  app.use("/api/ai", aiRouter);

  // Handle unknown routes
  app.use(notFoundMiddleware);

  // Centralized error handler
  app.use(errorMiddleware);

  return app;
};
