import UserProfile from "../models/user-profile.model.js";

import { AppError } from "../../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../../shared/errors/error-codes.js";

const PUBLIC_DONOR_PROJECTION = "_id name avatar bloodGroup district upazila";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const exactCaseInsensitiveMatch = (value) =>
  new RegExp(`^${escapeRegex(value)}$`, "i");

const toPublicDonor = (profile) => ({
  id: profile._id.toString(),
  name: profile.name,
  avatar: profile.avatar,
  bloodGroup: profile.bloodGroup,
  district: profile.district,
  upazila: profile.upazila,
});

export const searchPublicDonors = async ({
  bloodGroup,
  district,
  upazila,
  page,
  limit,
}) => {
  const filter = {
    role: "donor",
    status: "active",
    ...(bloodGroup ? { bloodGroup } : {}),
    ...(district ? { district: exactCaseInsensitiveMatch(district) } : {}),
    ...(upazila ? { upazila: exactCaseInsensitiveMatch(upazila) } : {}),
  };
  const skip = (page - 1) * limit;

  try {
    const [profiles, totalItems] = await Promise.all([
      UserProfile.find(filter)
        .select(PUBLIC_DONOR_PROJECTION)
        .sort({ name: 1, _id: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      UserProfile.countDocuments(filter),
    ]);

    return {
      donors: profiles.map(toPublicDonor),
      pagination: {
        page,
        limit,
        totalItems,
        totalPages: Math.ceil(totalItems / limit),
      },
    };
  } catch (error) {
    throw new AppError({
      message: "Unable to search donors.",
      statusCode: 500,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      cause: error,
    });
  }
};
