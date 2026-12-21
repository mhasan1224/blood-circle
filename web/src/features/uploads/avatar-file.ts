export const MAX_AVATAR_FILE_SIZE_BYTES = 2 * 1024 * 1024;

export const ACCEPTED_AVATAR_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export const AVATAR_FILE_ACCEPT = ACCEPTED_AVATAR_MIME_TYPES.join(",");

export const validateAvatarFile = (file: File): string | null => {
  const mimeType = file.type.toLowerCase();

  if (
    !ACCEPTED_AVATAR_MIME_TYPES.some(
      (acceptedType) => acceptedType === mimeType,
    )
  ) {
    return "Choose a JPEG, PNG, WebP, or GIF image.";
  }

  if (file.size === 0) {
    return "The selected image is empty. Choose another file.";
  }

  if (file.size > MAX_AVATAR_FILE_SIZE_BYTES) {
    return "Avatar image must be 2 MB or smaller.";
  }

  return null;
};
