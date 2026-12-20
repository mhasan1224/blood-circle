export const getSafeAvatarUrl = (avatar: string | null) => {
  if (!avatar) {
    return null;
  }

  try {
    const parsedUrl = new URL(avatar);
    return parsedUrl.protocol === "https:" ? parsedUrl.toString() : null;
  } catch {
    return null;
  }
};
