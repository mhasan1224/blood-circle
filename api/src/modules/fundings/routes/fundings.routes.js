import express, { Router } from "express";

import { authenticate } from "../../../middleware/authenticate.middleware.js";
import { requireRole } from "../../../middleware/require-role.middleware.js";
import {
  createFundingCheckout,
  getFundingHistory,
  getFundingSummary,
  getFundingStatus,
  getOwnFundingHistory,
  receiveStripeWebhook,
} from "../controllers/funding.controller.js";
import {
  validateCheckoutInput,
  validateFundingListQuery,
  validateFundingStatusQuery,
} from "../validations/funding.validation.js";

const fundingsRouter = Router();

fundingsRouter.post(
  "/webhook/stripe",
  express.raw({ type: "application/json", limit: "1mb" }),
  receiveStripeWebhook,
);
fundingsRouter.post(
  "/checkout-session",
  express.json({ limit: "1mb" }),
  authenticate,
  validateCheckoutInput,
  createFundingCheckout,
);
fundingsRouter.get("/summary", getFundingSummary);
fundingsRouter.get(
  "/my",
  authenticate,
  validateFundingListQuery,
  getOwnFundingHistory,
);
fundingsRouter.get(
  "/my/status",
  authenticate,
  validateFundingStatusQuery,
  getFundingStatus,
);
fundingsRouter.get(
  "/",
  authenticate,
  requireRole("admin"),
  validateFundingListQuery,
  getFundingHistory,
);

export default fundingsRouter;
