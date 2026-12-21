import {
  uploadAvatar,
  uploadProfileAvatar,
} from "../services/avatar-upload.service.js";

export const uploadRegistrationAvatar = async (_req, res) => {
  const url = await uploadAvatar(res.locals.avatarImage);

  return res.status(200).json({
    success: true,
    message: "Avatar uploaded successfully.",
    data: { url },
  });
};

export const uploadOwnProfileAvatar = async (req, res) => {
  const result = await uploadProfileAvatar(
    req.user.id,
    res.locals.avatarImage,
  );

  return res.status(200).json({
    success: true,
    message: "Avatar uploaded successfully.",
    data: result,
  });
};
