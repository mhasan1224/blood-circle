const APPROVED_AVATAR_HOST = "i.ibb.co";

export const isApprovedAvatarUrl = (value: unknown): value is string => {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value !== value.trim() ||
    value.includes("\\") ||
    /[\u0000-\u0020\u007f]/.test(value)
  ) {
    return false;
  }

  try {
    const url = new URL(value);
    const authority = /^https:\/\/([^/?#]*)/i.exec(value)?.[1];

    if (!authority) {
      return false;
    }

    return (
      !authority.includes("@") &&
      url.protocol === "https:" &&
      url.hostname === APPROVED_AVATAR_HOST &&
      url.port === "" &&
      url.username === "" &&
      url.password === ""
    );
  } catch {
    return false;
  }
};
