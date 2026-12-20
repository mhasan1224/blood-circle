import {
  getOwnUserProfile,
  updateOwnUserProfile,
} from "../services/user-profile.service.js";

export const getMyProfile = async (req, res) => {
  const profile = await getOwnUserProfile(req.user.id);

  return res.status(200).json({
    success: true,
    message: "User profile retrieved successfully.",
    data: { user: profile },
  });
};

export const updateMyProfile = async (req, res) => {
  const profile = await updateOwnUserProfile(
    req.user.id,
    res.locals.profileUpdate,
  );

  return res.status(200).json({
    success: true,
    message: "User profile updated successfully.",
    data: { user: profile },
  });
};
