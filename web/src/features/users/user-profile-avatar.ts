import { isApprovedAvatarUrl } from "@/lib/avatar-url";

export const getSafeAvatarUrl = (avatar: string | null) =>
  isApprovedAvatarUrl(avatar) ? avatar : null;
