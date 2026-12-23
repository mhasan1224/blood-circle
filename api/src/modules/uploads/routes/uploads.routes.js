import { Router } from "express";

import { avatarUploadRateLimitMiddleware } from "../avatar-upload-rate-limit.js";
import { uploadRegistrationAvatar } from "../controllers/avatar-upload.controller.js";
import { handleAvatarUpload } from "../validations/avatar-upload.validation.js";

const uploadsRouter = Router();

uploadsRouter.post(
  "/avatar",
  avatarUploadRateLimitMiddleware,
  handleAvatarUpload,
  uploadRegistrationAvatar,
);

export default uploadsRouter;
