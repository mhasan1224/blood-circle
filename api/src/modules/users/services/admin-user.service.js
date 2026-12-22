import UserProfile from "../models/user-profile.model.js";
import {
  SAFE_PROFILE_PROJECTION,
  toSafeUserProfile,
} from "./user-profile.service.js";
import { reviewVolunteerApplication } from "./volunteer-application.service.js";

import { AppError } from "../../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../../shared/errors/error-codes.js";

const forbidden = () =>
  new AppError({
    message: "You do not have permission to perform this action.",
    statusCode: 403,
    code: ERROR_CODES.FORBIDDEN,
  });

const userNotFound = () =>
  new AppError({
    message: "User profile was not found.",
    statusCode: 404,
    code: ERROR_CODES.USER_NOT_FOUND,
  });

const conflict = (message) =>
  new AppError({
    message,
    statusCode: 409,
    code: ERROR_CODES.CONFLICT,
  });

const internalError = (message, cause) =>
  new AppError({
    message,
    statusCode: 500,
    code: ERROR_CODES.INTERNAL_SERVER_ERROR,
    cause,
  });

const requireAdmin = (user) => {
  if (
    !user ||
    user.role !== "admin" ||
    user.status !== "active" ||
    !user.profileId
  ) {
    throw forbidden();
  }
};

const isSelf = (user, profileId) =>
  user.profileId?.toString().toLowerCase() ===
  profileId?.toString().toLowerCase();

const runDatabaseOperation = async (message, operation) => {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw internalError(message, error);
  }
};

const toPagination = (page, limit, totalItems) => ({
  page,
  limit,
  totalItems,
  totalPages: Math.ceil(totalItems / limit),
});

export const getAdminUserList = async (admin, filters) => {
  requireAdmin(admin);

  const { status, role, page, limit } = filters;
  const filter = {
    ...(status ? { status } : {}),
    ...(role ? { role } : {}),
  };
  const skip = (page - 1) * limit;

  return runDatabaseOperation("Unable to retrieve users.", async () => {
    const [profiles, totalItems] = await Promise.all([
      UserProfile.find(filter)
        .select(SAFE_PROFILE_PROJECTION)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      UserProfile.countDocuments(filter),
    ]);

    return {
      users: profiles.map(toSafeUserProfile),
      pagination: toPagination(page, limit, totalItems),
    };
  });
};

export const updateUserStatus = async (admin, profileId, status) => {
  requireAdmin(admin);

  if (status !== "active" && status !== "blocked") {
    throw conflict("Only active and blocked account statuses are supported.");
  }

  if (status === "blocked" && isSelf(admin, profileId)) {
    throw forbidden();
  }

  const previousStatus = status === "blocked" ? "active" : "blocked";

  return runDatabaseOperation("Unable to update the user status.", async () => {
    const updatedProfile = await UserProfile.findOneAndUpdate(
      { _id: profileId, status: previousStatus },
      { $set: { status } },
      { new: true, runValidators: true },
    )
      .select(SAFE_PROFILE_PROJECTION)
      .lean();

    if (updatedProfile) {
      return toSafeUserProfile(updatedProfile);
    }

    const currentProfile = await UserProfile.findById(profileId)
      .select("_id status")
      .lean();

    if (!currentProfile) {
      throw userNotFound();
    }

    throw conflict(
      status === "blocked"
        ? "Only active users can be blocked."
        : "Only blocked users can be unblocked.",
    );
  });
};

export const promoteUserRole = async (admin, profileId, role) => {
  requireAdmin(admin);

  if (isSelf(admin, profileId)) {
    throw forbidden();
  }

  if (role === "volunteer") {
    return reviewVolunteerApplication(admin, profileId, "approve");
  }

  const sourceRoles = role === "admin" ? ["donor", "volunteer"] : [];

  if (sourceRoles.length === 0) {
    throw conflict("Only donor and volunteer promotions are supported.");
  }

  return runDatabaseOperation("Unable to update the user role.", async () => {
    const updatedProfile = await UserProfile.findOneAndUpdate(
      { _id: profileId, role: { $in: sourceRoles } },
      { $set: { role } },
      { new: true, runValidators: true },
    )
      .select(SAFE_PROFILE_PROJECTION)
      .lean();

    if (updatedProfile) {
      return toSafeUserProfile(updatedProfile);
    }

    const currentProfile = await UserProfile.findById(profileId)
      .select("_id role")
      .lean();

    if (!currentProfile) {
      throw userNotFound();
    }

    throw conflict(
      role === "volunteer"
        ? "Only donors with a pending volunteer application can be approved."
        : "Only donors or volunteers can be promoted to admin.",
    );
  });
};
