
import UserProfile from "../models/user-profile.model.js";

/**
 * Creates an application profile for a Better Auth user.
 * Existing profiles are preserved to avoid overwriting
 * user-managed profile information.
 *
 * @param {object} authUser
 * @returns {Promise<void>}
 */
export const syncUserProfile = async (authUser) => {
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

  if (!authUserId || !name || !email) {
    throw new Error("Required Better Auth user fields are missing.");
  }

  await UserProfile.updateOne(
    { authUserId },
    {
      $setOnInsert: {
        authUserId,
        name,
        email,
        avatar: authUser.image || null,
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
};
