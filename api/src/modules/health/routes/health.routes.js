
import { Router } from "express";

import { authenticate } from "../../../middleware/authenticate.middleware.js";

import {
  getHealth,
  getAuthenticatedHealth,
} from "../controllers/health.controller.js";

const healthRouter = Router();

// Public health check
healthRouter.get("/", getHealth);

// Protected authentication test
healthRouter.get("/protected", authenticate, getAuthenticatedHealth);

export default healthRouter;
