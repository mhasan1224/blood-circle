import UserProfile from "../models/user-profile.model.js";
import { isApprovedAvatarUrl } from "../avatar-url.js";

import { AppError } from "../../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../../shared/errors/error-codes.js";

export const SAFE_PROFILE_PROJECTION =
  "_id name email avatar bloodGroup district upazila role status volunteerApplication.status volunteerApplication.submittedAt volunteerApplication.reviewedAt createdAt updatedAt";

const toSafeVolunteerApplication = (volunteerApplication) => ({
  status: volunteerApplication?.status ?? "not_applied",
  submittedAt: volunteerApplication?.submittedAt ?? null,
  reviewedAt: volunteerApplication?.reviewedAt ?? null,
});

export const toSafeUserProfile = (profile) => ({
  id: profile._id.toString(),
  name: profile.name,
  email: profile.email,
  avatar: profile.avatar,
  bloodGroup: profile.bloodGroup,
  district: profile.district,
  upazila: profile.upazila,
  role: profile.role,
  status: profile.status,
  volunteerApplication: toSafeVolunteerApplication(
    profile.volunteerApplication,
  ),
  createdAt: profile.createdAt,
  updatedAt: profile.updatedAt,
});

const profileNotFoundError = () =>
  new AppError({
    message: "User profile was not found.",
    statusCode: 404,
    code: ERROR_CODES.USER_NOT_FOUND,
  });

export const getOwnUserProfile = async (authUserId) => {
  let profile;

  try {
    profile = await UserProfile.findOne({ authUserId })
      .select(SAFE_PROFILE_PROJECTION)
      .lean();
  } catch (error) {
    throw new AppError({
      message: "Unable to retrieve your profile.",
      statusCode: 500,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      cause: error,
    });
  }

  if (!profile) {
    throw profileNotFoundError();
  }

  return toSafeUserProfile(profile);
};

const saveOwnUserProfileUpdates = async (authUserId, updates) => {
  let profile;

  try {
    profile = await UserProfile.findOneAndUpdate(
      { authUserId },
      { $set: updates },
      { new: true, runValidators: true },
    )
      .select(SAFE_PROFILE_PROJECTION)
      .lean();
  } catch (error) {
    throw new AppError({
      message: "Unable to update your profile.",
      statusCode: 500,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      cause: error,
    });
  }

  if (!profile) {
    throw profileNotFoundError();
  }

  return toSafeUserProfile(profile);
};

export const updateOwnUserProfile = async (authUserId, requestedUpdates) => {
  if (
    !requestedUpdates ||
    typeof requestedUpdates !== "object" ||
    Array.isArray(requestedUpdates)
  ) {
    throw new AppError({
      message: "Profile update is invalid.",
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
    });
  }

  const updates = {};

  if (requestedUpdates.name !== undefined) {
    updates.name = requestedUpdates.name;
  }

  if (requestedUpdates.bloodGroup !== undefined) {
    updates.bloodGroup = requestedUpdates.bloodGroup;
  }

  if (requestedUpdates.district !== undefined) {
    updates.district = requestedUpdates.district;
  }

  if (requestedUpdates.upazila !== undefined) {
    updates.upazila = requestedUpdates.upazila;
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError({
      message: "Profile update is invalid.",
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
    });
  }

  return saveOwnUserProfileUpdates(authUserId, updates);
};

export const updateOwnUserAvatar = async (authUserId, avatarUrl) => {
  if (!isApprovedAvatarUrl(avatarUrl)) {
    throw new AppError({
      message: "Avatar URL is invalid.",
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
    });
  }

  return saveOwnUserProfileUpdates(authUserId, { avatar: avatarUrl });
};
