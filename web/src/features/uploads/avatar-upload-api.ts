import { ApiClientError, requestApiData } from "@/lib/api-client";
import { isApprovedAvatarUrl } from "@/lib/avatar-url";
import { parseUserProfile } from "@/features/users/user-profile-api";
import type { UserProfile } from "@/features/users/user-profile-types";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const createAvatarFormData = (file: File) => {
  const formData = new FormData();
  formData.append("image", file, file.name || "avatar");
  return formData;
};

const parseUploadedAvatarUrl = (data: unknown) => {
  if (!isRecord(data) || !isApprovedAvatarUrl(data.url)) {
    throw new ApiClientError(
      "The server returned an invalid avatar URL.",
      502,
    );
  }

  return data.url;
};

export const uploadRegistrationAvatar = async (
  file: File,
): Promise<string> => {
  const data = await requestApiData("uploads/avatar", {
    method: "POST",
    body: createAvatarFormData(file),
    authentication: "none",
  });

  return parseUploadedAvatarUrl(data);
};

export const uploadOwnProfileAvatar = async (
  file: File,
): Promise<{ url: string; user: UserProfile }> => {
  const data = await requestApiData("users/me/avatar", {
    method: "POST",
    body: createAvatarFormData(file),
  });

  if (!isRecord(data) || !("user" in data)) {
    throw new ApiClientError(
      "The server returned an invalid avatar upload response.",
      502,
    );
  }

  return {
    url: parseUploadedAvatarUrl(data),
    user: parseUserProfile(data.user),
  };
};
