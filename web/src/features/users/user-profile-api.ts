import { ApiClientError, requestApiData } from "@/lib/api-client";
import { isApprovedAvatarUrl } from "@/lib/avatar-url";
import {
  BLOOD_GROUPS,
  VOLUNTEER_APPLICATION_STATUSES,
  type AccountStatus,
  type BloodGroup,
  type ProfileUpdate,
  type UserProfile,
  type UserRole,
  type VolunteerApplication,
  type VolunteerApplicationDecision,
  type VolunteerApplicationStatus,
} from "./user-profile-types";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNullableString = (value: unknown): value is string | null =>
  value === null || typeof value === "string";

const isNullableApprovedAvatarUrl = (value: unknown): value is string | null =>
  value === null || isApprovedAvatarUrl(value);

const isBloodGroup = (value: unknown): value is BloodGroup | null =>
  value === null ||
  (typeof value === "string" &&
    BLOOD_GROUPS.some((bloodGroup) => bloodGroup === value));

const isUserRole = (value: unknown): value is UserRole =>
  value === "donor" || value === "volunteer" || value === "admin";

const isAccountStatus = (value: unknown): value is AccountStatus =>
  value === "active" || value === "blocked";

const isVolunteerApplicationStatus = (
  value: unknown,
): value is VolunteerApplicationStatus =>
  typeof value === "string" &&
  VOLUNTEER_APPLICATION_STATUSES.some((status) => status === value);

const parseVolunteerApplication = (
  value: unknown,
): VolunteerApplication => {
  if (value === undefined) {
    return {
      status: "not_applied",
      submittedAt: null,
      reviewedAt: null,
    };
  }

  if (
    !isRecord(value) ||
    !isVolunteerApplicationStatus(value.status) ||
    !isNullableString(value.submittedAt) ||
    !isNullableString(value.reviewedAt)
  ) {
    throw new ApiClientError("The server returned an invalid profile.", 502);
  }

  return {
    status: value.status,
    submittedAt: value.submittedAt,
    reviewedAt: value.reviewedAt,
  };
};

export const parseUserProfile = (value: unknown): UserProfile => {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.email !== "string" ||
    !isNullableApprovedAvatarUrl(value.avatar) ||
    !isBloodGroup(value.bloodGroup) ||
    !isNullableString(value.district) ||
    !isNullableString(value.upazila) ||
    !isUserRole(value.role) ||
    !isAccountStatus(value.status) ||
    typeof value.createdAt !== "string" ||
    typeof value.updatedAt !== "string"
  ) {
    throw new ApiClientError(
      "The server returned an invalid profile.",
      502,
    );
  }

  return {
    id: value.id,
    name: value.name,
    email: value.email,
    avatar: value.avatar,
    bloodGroup: value.bloodGroup,
    district: value.district,
    upazila: value.upazila,
    role: value.role,
    status: value.status,
    volunteerApplication: parseVolunteerApplication(
      value.volunteerApplication,
    ),
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  };
};

const extractUserProfile = (data: unknown): UserProfile => {
  if (!isRecord(data) || !("user" in data)) {
    throw new ApiClientError(
      "The server returned an invalid profile response.",
      502,
    );
  }

  return parseUserProfile(data.user);
};

export type AdminUserList = {
  users: UserProfile[];
  pagination: {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
  };
};

type AdminUserFilters = {
  status?: AccountStatus;
  role?: UserRole;
  page: number;
  limit: number;
  signal?: AbortSignal;
};

const isNonNegativeInteger = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

const parseAdminUserList = (data: unknown): AdminUserList => {
  if (
    !isRecord(data) ||
    !Array.isArray(data.users) ||
    !isRecord(data.pagination) ||
    !isNonNegativeInteger(data.pagination.page) ||
    data.pagination.page < 1 ||
    !isNonNegativeInteger(data.pagination.limit) ||
    data.pagination.limit < 1 ||
    !isNonNegativeInteger(data.pagination.totalItems) ||
    !isNonNegativeInteger(data.pagination.totalPages)
  ) {
    throw new ApiClientError("The server returned an invalid user list.", 502);
  }

  return {
    users: data.users.map(parseUserProfile),
    pagination: {
      page: data.pagination.page,
      limit: data.pagination.limit,
      totalItems: data.pagination.totalItems,
      totalPages: data.pagination.totalPages,
    },
  };
};

export const getOwnUserProfile = async (
  signal?: AbortSignal,
): Promise<UserProfile> => {
  const data = await requestApiData("users/me", { signal });
  return extractUserProfile(data);
};

export const updateOwnUserProfile = async (
  updates: ProfileUpdate,
): Promise<UserProfile> => {
  const data = await requestApiData("users/me", {
    method: "PATCH",
    body: updates,
  });

  return extractUserProfile(data);
};

export const getAdminUsers = async ({
  status,
  role,
  page,
  limit,
  signal,
}: AdminUserFilters): Promise<AdminUserList> => {
  const query = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  if (status) {
    query.set("status", status);
  }

  if (role) {
    query.set("role", role);
  }

  const data = await requestApiData(`users?${query.toString()}`, { signal });
  return parseAdminUserList(data);
};

export const updateManagedUserStatus = async (
  profileId: string,
  status: AccountStatus,
): Promise<UserProfile> => {
  const data = await requestApiData(
    `users/${encodeURIComponent(profileId)}/status`,
    {
      method: "PATCH",
      body: { status },
    },
  );

  return extractUserProfile(data);
};

export const promoteManagedUserRole = async (
  profileId: string,
  role: Exclude<UserRole, "donor">,
): Promise<UserProfile> => {
  const data = await requestApiData(
    `users/${encodeURIComponent(profileId)}/role`,
    {
      method: "PATCH",
      body: { role },
    },
  );

  return extractUserProfile(data);
};

export type AdminVolunteerApplicationStatusFilter =
  | "all"
  | "pending"
  | "approved"
  | "rejected";

export type AdminVolunteerApplicationList = {
  applications: UserProfile[];
  pagination: {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
  };
};

type AdminVolunteerApplicationFilters = {
  status: AdminVolunteerApplicationStatusFilter;
  page: number;
  limit: number;
  signal?: AbortSignal;
};

const parseAdminVolunteerApplicationList = (
  data: unknown,
): AdminVolunteerApplicationList => {
  if (
    !isRecord(data) ||
    !Array.isArray(data.applications) ||
    !isRecord(data.pagination) ||
    !isNonNegativeInteger(data.pagination.page) ||
    data.pagination.page < 1 ||
    !isNonNegativeInteger(data.pagination.limit) ||
    data.pagination.limit < 1 ||
    !isNonNegativeInteger(data.pagination.totalItems) ||
    !isNonNegativeInteger(data.pagination.totalPages)
  ) {
    throw new ApiClientError(
      "The server returned an invalid volunteer application list.",
      502,
    );
  }

  return {
    applications: data.applications.map(parseUserProfile),
    pagination: {
      page: data.pagination.page,
      limit: data.pagination.limit,
      totalItems: data.pagination.totalItems,
      totalPages: data.pagination.totalPages,
    },
  };
};

export const submitOwnVolunteerApplication = async (): Promise<UserProfile> => {
  const data = await requestApiData("users/me/volunteer-application", {
    method: "POST",
  });

  return extractUserProfile(data);
};

export const getAdminVolunteerApplications = async ({
  status,
  page,
  limit,
  signal,
}: AdminVolunteerApplicationFilters): Promise<AdminVolunteerApplicationList> => {
  const query = new URLSearchParams({
    status,
    page: String(page),
    limit: String(limit),
  });

  const data = await requestApiData(
    `users/volunteer-applications?${query.toString()}`,
    { signal },
  );

  return parseAdminVolunteerApplicationList(data);
};

export const reviewManagedVolunteerApplication = async (
  profileId: string,
  decision: VolunteerApplicationDecision,
): Promise<UserProfile> => {
  const data = await requestApiData(
    `users/volunteer-applications/${encodeURIComponent(profileId)}/review`,
    {
      method: "PATCH",
      body: { decision },
    },
  );

  return extractUserProfile(data);
};
