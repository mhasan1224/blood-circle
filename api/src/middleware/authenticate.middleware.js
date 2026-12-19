
import {
  verifyAuthToken,
  isInvalidAuthTokenError,
  AuthKeyServiceError,
} from "../config/jwt.js";

import UserProfile from "../modules/users/models/user-profile.model.js";

import { AppError } from "../shared/errors/app-error.js";
import { ERROR_CODES } from "../shared/errors/error-codes.js";

export const authenticate = async (req, res, next) => {
  const authorization = req.get("authorization");

  if (!authorization) {
    return next(
      new AppError({
        message: "Authentication is required.",
        statusCode: 401,
        code: ERROR_CODES.UNAUTHENTICATED,
      }),
    );
  }

  const bearerMatch = authorization.match(/^Bearer\s+(\S+)$/i);

  if (!bearerMatch) {
    return next(
      new AppError({
        message: "A valid Bearer token is required.",
        statusCode: 401,
        code: ERROR_CODES.UNAUTHENTICATED,
      }),
    );
  }

  let payload;

  try {
    payload = await verifyAuthToken(bearerMatch[1]);
  } catch (error) {
    if (error instanceof AuthKeyServiceError) {
      return next(
        new AppError({
          message: "Authentication service is temporarily unavailable.",
          statusCode: 503,
          code: ERROR_CODES.SERVICE_UNAVAILABLE,
          cause: error,
        }),
      );
    }

    if (isInvalidAuthTokenError(error)) {
      return next(
        new AppError({
          message: "Invalid or expired authentication token.",
          statusCode: 401,
          code: ERROR_CODES.UNAUTHENTICATED,
        }),
      );
    }

    return next(error);
  }

  if (typeof payload.sub !== "string" || !payload.sub) {
    return next(
      new AppError({
        message: "Authentication token does not contain a valid user identity.",
        statusCode: 401,
        code: ERROR_CODES.UNAUTHENTICATED,
      }),
    );
  }

  try {
    const userProfile = await UserProfile.findOne({
      authUserId: payload.sub,
    })
      .select(
        "_id authUserId name email avatar bloodGroup district upazila role status",
      )
      .lean();

    if (!userProfile) {
      return next(
        new AppError({
          message: "User profile was not found.",
          statusCode: 401,
          code: ERROR_CODES.USER_NOT_FOUND,
        }),
      );
    }

    if (userProfile.status !== "active") {
      return next(
        new AppError({
          message: "Your account is blocked. Please contact an administrator.",
          statusCode: 403,
          code: ERROR_CODES.ACCOUNT_BLOCKED,
        }),
      );
    }

    req.user = {
      id: userProfile.authUserId,
      profileId: userProfile._id,
      name: userProfile.name,
      email: userProfile.email,
      avatar: userProfile.avatar,
      bloodGroup: userProfile.bloodGroup,
      district: userProfile.district,
      upazila: userProfile.upazila,
      role: userProfile.role,
      status: userProfile.status,
    };

    req.auth = payload;

    return next();
  } catch (error) {
    return next(error);
  }
};
