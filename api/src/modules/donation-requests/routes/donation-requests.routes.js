import { Router } from "express";

import { authenticate } from "../../../middleware/authenticate.middleware.js";
import { requireRole } from "../../../middleware/require-role.middleware.js";
import {
  confirmRequest,
  createRequest,
  getAllRequests,
  getOwnRequests,
  getPublicRequests,
  getRequest,
  removeRequest,
  updateRequest,
  updateRequestStatus,
} from "../controllers/donation-request.controller.js";
import {
  validateCreateDonationRequest,
  validateDonationRequestId,
  validateDonationRequestListQuery,
  validateDonationRequestStatus,
  validatePublicDonationRequestListQuery,
  validateUpdateDonationRequest,
} from "../validations/donation-request.validation.js";

const donationRequestsRouter = Router();

donationRequestsRouter.get(
  "/public",
  validatePublicDonationRequestListQuery,
  getPublicRequests,
);
donationRequestsRouter.post(
  "/",
  authenticate,
  requireRole("donor"),
  validateCreateDonationRequest,
  createRequest,
);
donationRequestsRouter.get(
  "/my",
  authenticate,
  requireRole("donor"),
  validateDonationRequestListQuery,
  getOwnRequests,
);
donationRequestsRouter.get(
  "/",
  authenticate,
  requireRole("volunteer", "admin"),
  validateDonationRequestListQuery,
  getAllRequests,
);
donationRequestsRouter.get(
  "/:id",
  authenticate,
  validateDonationRequestId,
  getRequest,
);
donationRequestsRouter.patch(
  "/:id",
  authenticate,
  requireRole("donor"),
  validateDonationRequestId,
  validateUpdateDonationRequest,
  updateRequest,
);
donationRequestsRouter.delete(
  "/:id",
  authenticate,
  requireRole("donor", "admin"),
  validateDonationRequestId,
  removeRequest,
);
donationRequestsRouter.patch(
  "/:id/status",
  authenticate,
  requireRole("donor", "volunteer", "admin"),
  validateDonationRequestId,
  validateDonationRequestStatus,
  updateRequestStatus,
);
donationRequestsRouter.post(
  "/:id/confirm-donation",
  authenticate,
  requireRole("donor"),
  validateDonationRequestId,
  confirmRequest,
);

export default donationRequestsRouter;
