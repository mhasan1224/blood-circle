import { AppError } from "../../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../../shared/errors/error-codes.js";
import { updateOwnUserAvatar } from "../../users/services/user-profile.service.js";
import { uploadImageToImgBB } from "./imgbb-client.service.js";

export const uploadAvatar = (image) => uploadImageToImgBB(image);

export const uploadProfileAvatar = async (authUserId, image) => {
  if (typeof authUserId !== "string" || authUserId.trim().length === 0) {
    throw new AppError({
      message: "Authentication is required.",
      statusCode: 401,
      code: ERROR_CODES.UNAUTHENTICATED,
    });
  }

  const url = await uploadImageToImgBB(image);
  const user = await updateOwnUserAvatar(authUserId, url);

  return { url, user };
};
