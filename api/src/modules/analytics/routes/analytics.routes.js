import { Router } from "express";

import { authenticate } from "../../../middleware/authenticate.middleware.js";
import { requireRole } from "../../../middleware/require-role.middleware.js";
import { getDashboardSummary } from "../controllers/analytics.controller.js";

const analyticsRouter = Router();

analyticsRouter.get(
  "/dashboard",
  authenticate,
  requireRole("admin", "volunteer"),
  getDashboardSummary,
);

export default analyticsRouter;
