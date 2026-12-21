import { Router } from "express";

import { uploadRegistrationAvatar } from "../controllers/avatar-upload.controller.js";
import { handleAvatarUpload } from "../validations/avatar-upload.validation.js";

const uploadsRouter = Router();

uploadsRouter.post(
  "/avatar",
  handleAvatarUpload,
  uploadRegistrationAvatar,
);

export default uploadsRouter;
