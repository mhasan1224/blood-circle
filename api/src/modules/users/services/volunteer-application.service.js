import UserProfile from "../models/user-profile.model.js";
import {
  SAFE_PROFILE_PROJECTION,
  toSafeUserProfile,
} from "./user-profile.service.js";

import { AppError } from "../../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../../shared/errors/error-codes.js";

const forbid = (message = "You do not have permission to perform this action.") =>
  new AppError({
    message,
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
    throw forbid();
  }
};

const isSelf = (admin, profileId) =>
  admin.profileId?.toString().toLowerCase() ===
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

const getApplicationStatus = (profile) =>
  profile.volunteerApplication?.status ?? "not_applied";

const ADMIN_APPLICATION_LIST_STATUSES = new Set([
  "pending",
  "approved",
  "rejected",
  "all",
]);

export const applyForVolunteer = async (applicant) => {
  if (!applicant?.profileId || applicant.role !== "donor") {
    throw forbid("Only donor accounts can apply for volunteer access.");
  }

  if (applicant.status !== "active") {
    throw forbid("Only active donor accounts can apply for volunteer access.");
  }

  const profileId = applicant.profileId.toString();
  const submittedAt = new Date();

  return runDatabaseOperation(
    "Unable to submit your volunteer application.",
    async () => {
      const updatedProfile = await UserProfile.findOneAndUpdate(
        {
          _id: profileId,
          role: "donor",
          status: "active",
          $or: [
            {
              "volunteerApplication.status": {
                $in: ["not_applied", "rejected"],
              },
            },
            { volunteerApplication: { $exists: false } },
            { "volunteerApplication.status": { $exists: false } },
          ],
        },
        {
          $set: {
            "volunteerApplication.status": "pending",
            "volunteerApplication.submittedAt": submittedAt,
            "volunteerApplication.reviewedAt": null,
            "volunteerApplication.reviewedByProfileId": null,
          },
          $push: {
            "volunteerApplication.history": {
              status: "pending",
              at: submittedAt,
              actorProfileId: null,
            },
          },
        },
        { new: true, runValidators: true },
      )
        .select(SAFE_PROFILE_PROJECTION)
        .lean();

      if (updatedProfile) {
        return toSafeUserProfile(updatedProfile);
      }

      const currentProfile = await UserProfile.findById(profileId)
        .select("_id role status volunteerApplication.status")
        .lean();

      if (!currentProfile) {
        throw userNotFound();
      }

      if (currentProfile.role !== "donor") {
        throw conflict(
          "Volunteer applications are only available to donor accounts.",
        );
      }

      if (currentProfile.status !== "active") {
        throw conflict("Only active donor accounts can apply for volunteer access.");
      }

      const status = getApplicationStatus(currentProfile);

      if (status === "pending") {
        throw conflict("Your volunteer application is already awaiting admin approval.");
      }

      if (status === "approved") {
        throw conflict("An approved volunteer application cannot be submitted again.");
      }

      throw conflict("Your volunteer application could not be updated. Please try again.");
    },
  );
};

export const getAdminVolunteerApplications = async (
  admin,
  { status = "pending", page, limit },
) => {
  requireAdmin(admin);

  if (!ADMIN_APPLICATION_LIST_STATUSES.has(status)) {
    throw new AppError({
      message: "Volunteer application status filter is invalid.",
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
    });
  }

  const filter =
    status === "all"
      ? {
          "volunteerApplication.status": {
            $in: ["pending", "approved", "rejected"],
          },
        }
      : { "volunteerApplication.status": status };
  const skip = (page - 1) * limit;

  return runDatabaseOperation(
    "Unable to retrieve volunteer applications.",
    async () => {
      const [applications, totalItems] = await Promise.all([
        UserProfile.find(filter)
          .select(SAFE_PROFILE_PROJECTION)
          .sort({ "volunteerApplication.submittedAt": -1, _id: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        UserProfile.countDocuments(filter),
      ]);

      return {
        applications: applications.map(toSafeUserProfile),
        pagination: toPagination(page, limit, totalItems),
      };
    },
  );
};

export const reviewVolunteerApplication = async (
  admin,
  profileId,
  decision,
) => {
  requireAdmin(admin);

  if (decision !== "approve" && decision !== "reject") {
    throw conflict("Only approve and reject decisions are supported.");
  }

  if (isSelf(admin, profileId)) {
    throw forbid("You cannot review your own volunteer application.");
  }

  const reviewedAt = new Date();
  const actorProfileId = admin.profileId.toString();
  const isApproval = decision === "approve";
  const historyEntry = {
    status: isApproval ? "approved" : "rejected",
    at: reviewedAt,
    actorProfileId,
  };
  const update = isApproval
    ? {
        $set: {
          role: "volunteer",
          "volunteerApplication.status": "approved",
          "volunteerApplication.reviewedAt": reviewedAt,
          "volunteerApplication.reviewedByProfileId": actorProfileId,
        },
        $push: { "volunteerApplication.history": historyEntry },
      }
    : {
        $set: {
          "volunteerApplication.status": "rejected",
          "volunteerApplication.reviewedAt": reviewedAt,
          "volunteerApplication.reviewedByProfileId": actorProfileId,
        },
        $push: { "volunteerApplication.history": historyEntry },
      };

  return runDatabaseOperation(
    "Unable to review the volunteer application.",
    async () => {
      const updatedProfile = await UserProfile.findOneAndUpdate(
        {
          _id: profileId,
          role: "donor",
          "volunteerApplication.status": "pending",
          ...(isApproval ? { status: "active" } : {}),
        },
        update,
        { new: true, runValidators: true },
      )
        .select(SAFE_PROFILE_PROJECTION)
        .lean();

      if (updatedProfile) {
        return toSafeUserProfile(updatedProfile);
      }

      const currentProfile = await UserProfile.findById(profileId)
        .select("_id role status volunteerApplication.status")
        .lean();

      if (!currentProfile) {
        throw userNotFound();
      }

      if (currentProfile.role !== "donor") {
        throw conflict("Only donor accounts can have volunteer applications reviewed.");
      }

      const status = getApplicationStatus(currentProfile);

      if (status !== "pending") {
        throw conflict("Only pending volunteer applications can be reviewed.");
      }

      if (isApproval && currentProfile.status !== "active") {
        throw conflict("Only active applicants can be approved.");
      }

      throw conflict("The volunteer application could not be reviewed. Please try again.");
    },
  );
};
