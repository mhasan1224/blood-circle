import { ApiClientError, requestApiData } from "@/lib/api-client";
import {
  BLOOD_GROUPS,
  type BloodGroup,
} from "@/features/users/user-profile-types";

export type DonorSearchCriteria = {
  bloodGroup?: BloodGroup;
  divisionCode?: string;
  district?: string;
  upazila?: string;
};

export type DonorSearchParameters = DonorSearchCriteria & {
  page: number;
  limit: number;
  signal?: AbortSignal;
};

export type PublicDonor = {
  id: string;
  name: string;
  avatar: string | null;
  bloodGroup: BloodGroup | null;
  district: string | null;
  upazila: string | null;
};

export type DonorSearchResult = {
  donors: PublicDonor[];
  pagination: {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
  };
};

const PUBLIC_DONOR_FIELDS = [
  "id",
  "name",
  "avatar",
  "bloodGroup",
  "district",
  "upazila",
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNullableString = (value: unknown): value is string | null =>
  value === null || typeof value === "string";

const isBloodGroup = (value: unknown): value is BloodGroup | null =>
  value === null ||
  (typeof value === "string" &&
    BLOOD_GROUPS.some((bloodGroup) => bloodGroup === value));

const invalidResponse = (message: string) => new ApiClientError(message, 502);

const parseDonor = (value: unknown): PublicDonor => {
  if (
    !isRecord(value) ||
    Object.keys(value).sort().join(",") !==
      [...PUBLIC_DONOR_FIELDS].sort().join(",") ||
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    !isNullableString(value.avatar) ||
    !isBloodGroup(value.bloodGroup) ||
    !isNullableString(value.district) ||
    !isNullableString(value.upazila)
  ) {
    throw invalidResponse("The server returned an invalid donor result.");
  }

  return {
    id: value.id,
    name: value.name,
    avatar: value.avatar,
    bloodGroup: value.bloodGroup,
    district: value.district,
    upazila: value.upazila,
  };
};

const parsePagination = (value: unknown) => {
  if (
    !isRecord(value) ||
    typeof value.page !== "number" ||
    typeof value.limit !== "number" ||
    typeof value.totalItems !== "number" ||
    typeof value.totalPages !== "number" ||
    !Number.isInteger(value.page) ||
    !Number.isInteger(value.limit) ||
    !Number.isInteger(value.totalItems) ||
    !Number.isInteger(value.totalPages) ||
    value.page < 1 ||
    value.limit < 1 ||
    value.totalItems < 0 ||
    value.totalPages < 0
  ) {
    throw invalidResponse("The server returned invalid pagination details.");
  }

  return {
    page: value.page,
    limit: value.limit,
    totalItems: value.totalItems,
    totalPages: value.totalPages,
  };
};

const parseDonorSearchResult = (value: unknown): DonorSearchResult => {
  if (!isRecord(value) || !Array.isArray(value.donors)) {
    throw invalidResponse("The server returned an invalid donor search result.");
  }

  return {
    donors: value.donors.map(parseDonor),
    pagination: parsePagination(value.pagination),
  };
};

export const searchDonors = async ({
  bloodGroup,
  divisionCode,
  district,
  upazila,
  page,
  limit,
  signal,
}: DonorSearchParameters): Promise<DonorSearchResult> => {
  const query = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  if (bloodGroup) {
    query.set("bloodGroup", bloodGroup);
  }

  if (divisionCode?.trim()) {
    query.set("divisionCode", divisionCode.trim());
  }

  if (district?.trim()) {
    query.set("district", district.trim());
  }

  if (upazila?.trim()) {
    query.set("upazila", upazila.trim());
  }

  const data = await requestApiData(`users/search-donors?${query.toString()}`, {
    authentication: "none",
    signal,
  });

  return parseDonorSearchResult(data);
};
