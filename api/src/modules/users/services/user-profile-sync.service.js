
import UserProfile from "../models/user-profile.model.js";
import { isApprovedAvatarUrl } from "../avatar-url.js";
import { getRegistrationProfileFields } from "../validations/registration.validation.js";

const isGoogleOAuthContext = (context) =>
  context?.path === "/callback/:id" && context?.params?.id === "google";

const getNewProfileFields = (context) => {
  if (context?.path === "/sign-up/email") {
    return {
      ...getRegistrationProfileFields(context),
      isGoogleOAuth: false,
    };
  }

  if (isGoogleOAuthContext(context)) {
    return {
      bloodGroup: null,
      district: null,
      upazila: null,
      registrationRole: "donor",
      isGoogleOAuth: true,
    };
  }

  throw new Error("Registration context is missing or invalid.");
};

const createVolunteerApplication = (registrationRole) => {
  if (registrationRole !== "volunteer") {
    return {
      status: "not_applied",
      submittedAt: null,
      reviewedAt: null,
      reviewedByProfileId: null,
      history: [],
    };
  }

  const submittedAt = new Date();

  return {
    status: "pending",
    submittedAt,
    reviewedAt: null,
    reviewedByProfileId: null,
    history: [
      {
        status: "pending",
        at: submittedAt,
        actorProfileId: null,
      },
    ],
  };
};

/**
 * Creates an application profile for a Better Auth user.
 * Existing profiles are preserved to avoid overwriting
 * user-managed profile information.
 *
 * @param {object} authUser
 * @param {object} context
 * @returns {Promise<void>}
 */
export const syncUserProfile = async (authUser, context) => {
  if (
    !authUser ||
    typeof authUser.id !== "string" ||
    typeof authUser.name !== "string" ||
    typeof authUser.email !== "string"
  ) {
    throw new Error("Invalid Better Auth user data for profile synchronization.");
  }

  const authUserId = authUser.id.trim();
  const name = authUser.name.trim();
  const email = authUser.email.trim().toLowerCase();
  const newProfileFields = getNewProfileFields(context);
  const avatar = newProfileFields.isGoogleOAuth
    ? null
    : authUser.image ?? null;

  if (!authUserId || !name || !email) {
    throw new Error("Required Better Auth user fields are missing.");
  }

  if (
    newProfileFields.isGoogleOAuth &&
    (authUser.emailVerified !== true || !email)
  ) {
    throw new Error("Google account email must be verified.");
  }

  if (avatar !== null && !isApprovedAvatarUrl(avatar)) {
    throw new Error("Better Auth user image URL is invalid.");
  }

  try {
    await UserProfile.updateOne(
      { authUserId },
      {
        $setOnInsert: {
          authUserId,
          name,
          email,
          avatar,
          bloodGroup: newProfileFields.bloodGroup,
          district: newProfileFields.district,
          upazila: newProfileFields.upazila,
          role: "donor",
          status: "active",
          volunteerApplication: createVolunteerApplication(
            newProfileFields.registrationRole,
          ),
        },
      },
      {
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    );
  } catch (error) {
    if (error?.code !== 11000) {
      throw new Error("Unable to synchronize the application profile.");
    }

    let existingProfile;

    try {
      existingProfile = await UserProfile.exists({ authUserId });
    } catch {
      throw new Error("Unable to verify the existing application profile.");
    }

    if (existingProfile) {
      return;
    }

    throw new Error("An application profile conflicts with an existing record.");
  }
};
