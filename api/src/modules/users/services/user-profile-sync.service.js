
import UserProfile from "../models/user-profile.model.js";
import { isApprovedAvatarUrl } from "../avatar-url.js";
import { getRegistrationProfileFields } from "../validations/registration.validation.js";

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
  const avatar = authUser.image ?? null;
  const registrationFields = getRegistrationProfileFields(context);

  if (!authUserId || !name || !email) {
    throw new Error("Required Better Auth user fields are missing.");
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
          bloodGroup: registrationFields.bloodGroup,
          district: registrationFields.district,
          upazila: registrationFields.upazila,
          role: "donor",
          status: "active",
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
