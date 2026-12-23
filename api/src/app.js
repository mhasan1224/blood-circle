import express from "express";

import { configureApplication } from "./application.js";
import { connectDatabase } from "./config/database.js";
import { initializeServerlessDependencies } from "./serverless-bootstrap.js";

const loadAuthHandler = async () => {
  const { authHandler } = await import(
    "./modules/auth/routes/auth.routes.js"
  );

  return authHandler;
};

const authHandler = await initializeServerlessDependencies({
  connectDatabase,
  loadAuthHandler,
});

const app = configureApplication(express(), { authHandler });

export default app;
