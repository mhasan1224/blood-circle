import { Router } from "express";

import { authenticate } from "../../../middleware/authenticate.middleware.js";
import { requireRole } from "../../../middleware/require-role.middleware.js";
import {
  listUsers,
  promoteManagedUserRole,
  updateManagedUserStatus,
} from "../controllers/admin-user.controller.js";
import {
  getMyProfile,
  updateMyProfile,
} from "../controllers/user-profile.controller.js";
import { uploadOwnProfileAvatar } from "../../uploads/controllers/avatar-upload.controller.js";
import { handleAvatarUpload } from "../../uploads/validations/avatar-upload.validation.js";
import { searchDonors } from "../controllers/donor-search.controller.js";
import {
  validateAdminUserId,
  validateAdminUserListQuery,
  validateUserRolePromotion,
  validateUserStatusUpdate,
} from "../validations/admin-user.validation.js";
import { validateDonorSearchQuery } from "../validations/donor-search.validation.js";
import { validateProfileUpdate } from "../validations/user-profile.validation.js";

const usersRouter = Router();

usersRouter.get(
  "/search-donors",
  validateDonorSearchQuery,
  searchDonors,
);

usersRouter.get(
  "/",
  authenticate,
  requireRole("admin"),
  validateAdminUserListQuery,
  listUsers,
);
usersRouter.patch(
  "/:id/status",
  authenticate,
  requireRole("admin"),
  validateAdminUserId,
  validateUserStatusUpdate,
  updateManagedUserStatus,
);
usersRouter.patch(
  "/:id/role",
  authenticate,
  requireRole("admin"),
  validateAdminUserId,
  validateUserRolePromotion,
  promoteManagedUserRole,
);

usersRouter.get("/me", authenticate, getMyProfile);
usersRouter.patch("/me", authenticate, validateProfileUpdate, updateMyProfile);
usersRouter.post(
  "/me/avatar",
  authenticate,
  handleAvatarUpload,
  uploadOwnProfileAvatar,
);

export default usersRouter;
