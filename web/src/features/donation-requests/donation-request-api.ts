import { ApiClientError, requestApiData } from "@/lib/api-client";
import type {
  DonationRequest,
  DonationRequestDetails,
  DonationRequestFilters,
  DonationRequestFields,
  DonationRequestList,
  DonationRequestPagination,
  DonationRequestStatus,
  PublicDonationRequest,
} from "./donation-request-types";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const REQUEST_STATUSES = ["pending", "inprogress", "done", "canceled"];
const PUBLIC_FIELDS = [
  "id",
  "recipientDistrict",
  "recipientUpazila",
  "bloodGroup",
  "donationDate",
  "donationTime",
  "status",
  "createdAt",
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isAssignedDonor = (
  value: unknown,
): value is { id: string; name: string; email: string } =>
  isRecord(value) &&
  typeof value.id === "string" &&
  typeof value.name === "string" &&
  typeof value.email === "string";

const isValidDateOnly = (value: unknown): value is string => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
};

const isIsoDateTime = (value: unknown): value is string =>
  typeof value === "string" &&
  Number.isFinite(Date.parse(value)) &&
  value.includes("T");

const isBloodGroup = (
  value: unknown,
): value is DonationRequest["bloodGroup"] =>
  typeof value === "string" &&
  BLOOD_GROUPS.some((bloodGroup) => bloodGroup === value);

const isRequestStatus = (value: unknown): value is DonationRequestStatus =>
  typeof value === "string" && REQUEST_STATUSES.includes(value);

const invalidResponse = (message = "The server returned an invalid donation request.") =>
  new ApiClientError(message, 502);

const parsePrivateRequest = (value: unknown): DonationRequest => {
  if (
    !isRecord(value) ||
    "requesterId" in value ||
    typeof value.id !== "string" ||
    typeof value.requesterName !== "string" ||
    typeof value.requesterEmail !== "string" ||
    (value.assignedDonor !== null && !isAssignedDonor(value.assignedDonor)) ||
    typeof value.recipientName !== "string" ||
    typeof value.recipientDistrict !== "string" ||
    typeof value.recipientUpazila !== "string" ||
    typeof value.hospitalName !== "string" ||
    typeof value.fullAddress !== "string" ||
    !isBloodGroup(value.bloodGroup) ||
    !isValidDateOnly(value.donationDate) ||
    typeof value.donationTime !== "string" ||
    !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value.donationTime) ||
    typeof value.requestMessage !== "string" ||
    !isRequestStatus(value.status) ||
    !isIsoDateTime(value.createdAt) ||
    !isIsoDateTime(value.updatedAt)
  ) {
    throw invalidResponse();
  }

  return {
    id: value.id,
    requesterName: value.requesterName,
    requesterEmail: value.requesterEmail,
    assignedDonor:
      value.assignedDonor === null
        ? null
        : value.assignedDonor,
    recipientName: value.recipientName,
    recipientDistrict: value.recipientDistrict,
    recipientUpazila: value.recipientUpazila,
    hospitalName: value.hospitalName,
    fullAddress: value.fullAddress,
    bloodGroup: value.bloodGroup,
    donationDate: value.donationDate,
    donationTime: value.donationTime,
    requestMessage: value.requestMessage,
    status: value.status,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  };
};

const parsePublicRequest = (value: unknown): PublicDonationRequest => {
  if (
    !isRecord(value) ||
    Object.keys(value).sort().join(",") !== [...PUBLIC_FIELDS].sort().join(",") ||
    typeof value.id !== "string" ||
    typeof value.recipientDistrict !== "string" ||
    typeof value.recipientUpazila !== "string" ||
    !isBloodGroup(value.bloodGroup) ||
    !isValidDateOnly(value.donationDate) ||
    typeof value.donationTime !== "string" ||
    !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value.donationTime) ||
    value.status !== "pending" ||
    !isIsoDateTime(value.createdAt)
  ) {
    throw invalidResponse("The server returned an invalid public request.");
  }

  return {
    id: value.id,
    recipientDistrict: value.recipientDistrict,
    recipientUpazila: value.recipientUpazila,
    bloodGroup: value.bloodGroup,
    donationDate: value.donationDate,
    donationTime: value.donationTime,
    status: "pending",
    createdAt: value.createdAt,
  };
};

const parsePagination = (value: unknown): DonationRequestPagination => {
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

const parseRequestDetails = (value: unknown): DonationRequestDetails => {
  if (
    !isRecord(value) ||
    "requesterId" in value ||
    typeof value.id !== "string" ||
    (value.assignedDonor !== null && !isAssignedDonor(value.assignedDonor)) ||
    typeof value.recipientName !== "string" ||
    typeof value.recipientDistrict !== "string" ||
    typeof value.recipientUpazila !== "string" ||
    typeof value.hospitalName !== "string" ||
    typeof value.fullAddress !== "string" ||
    !isBloodGroup(value.bloodGroup) ||
    !isValidDateOnly(value.donationDate) ||
    typeof value.donationTime !== "string" ||
    !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value.donationTime) ||
    typeof value.requestMessage !== "string" ||
    !isRequestStatus(value.status) ||
    !isIsoDateTime(value.createdAt) ||
    !isIsoDateTime(value.updatedAt)
  ) {
    throw invalidResponse();
  }

  const hasRequesterName = typeof value.requesterName === "string";
  const hasRequesterEmail = typeof value.requesterEmail === "string";
  const hasRequesterIdentity = hasRequesterName && hasRequesterEmail;
  const omittedBothRequesterFields =
    !("requesterName" in value) && !("requesterEmail" in value);

  if (
    hasRequesterIdentity ||
    (omittedBothRequesterFields &&
      value.status === "pending" &&
      value.assignedDonor === null)
  ) {
    return {
      id: value.id,
      ...(hasRequesterIdentity
        ? {
            requesterName: value.requesterName as string,
            requesterEmail: value.requesterEmail as string,
          }
        : {}),
      assignedDonor: value.assignedDonor === null ? null : value.assignedDonor,
      recipientName: value.recipientName,
      recipientDistrict: value.recipientDistrict,
      recipientUpazila: value.recipientUpazila,
      hospitalName: value.hospitalName,
      fullAddress: value.fullAddress,
      bloodGroup: value.bloodGroup,
      donationDate: value.donationDate,
      donationTime: value.donationTime,
      requestMessage: value.requestMessage,
      status: value.status,
      createdAt: value.createdAt,
      updatedAt: value.updatedAt,
    };
  }

  throw invalidResponse();
};

const extractRequest = (data: unknown): DonationRequest => {
  if (!isRecord(data) || !("request" in data)) {
    throw invalidResponse("The server returned an invalid request response.");
  }

  return parsePrivateRequest(data.request);
};

const extractRequestDetails = (data: unknown): DonationRequestDetails => {
  if (!isRecord(data) || !("request" in data)) {
    throw invalidResponse("The server returned an invalid request response.");
  }

  return parseRequestDetails(data.request);
};

const extractList = <T>(
  data: unknown,
  parseRequest: (value: unknown) => T,
): DonationRequestList<T> => {
  if (!isRecord(data) || !Array.isArray(data.requests)) {
    throw invalidResponse("The server returned an invalid request list.");
  }

  return {
    requests: data.requests.map(parseRequest),
    pagination: parsePagination(data.pagination),
  };
};

const getListPath = (path: string, filters: DonationRequestFilters) => {
  const query = new URLSearchParams();
  query.set("page", String(filters.page ?? 1));
  query.set("limit", String(filters.limit ?? 10));

  if (filters.status) {
    query.set("status", filters.status);
  }

  if (filters.bloodGroup) {
    query.set("bloodGroup", filters.bloodGroup);
  }

  return `${path}?${query.toString()}`;
};

export const getPublicDonationRequests = async (
  filters: DonationRequestFilters = {},
): Promise<DonationRequestList<PublicDonationRequest>> => {
  const data = await requestApiData(
    getListPath("donation-requests/public", filters),
    { authentication: "none", signal: filters.signal },
  );

  return extractList(data, parsePublicRequest);
};

export const getOwnDonationRequests = async (
  filters: DonationRequestFilters = {},
): Promise<DonationRequestList<DonationRequest>> => {
  const data = await requestApiData(
    getListPath("donation-requests/my", filters),
    { signal: filters.signal },
  );

  return extractList(data, parsePrivateRequest);
};

export const getAllDonationRequests = async (
  filters: DonationRequestFilters = {},
): Promise<DonationRequestList<DonationRequest>> => {
  const data = await requestApiData(
    getListPath("donation-requests", filters),
    { signal: filters.signal },
  );

  return extractList(data, parsePrivateRequest);
};

export const getDonationRequest = async (
  id: string,
  signal?: AbortSignal,
): Promise<DonationRequestDetails> => {
  const data = await requestApiData(
    `donation-requests/${encodeURIComponent(id)}`,
    { signal },
  );

  return extractRequestDetails(data);
};

export const createDonationRequest = async (
  fields: DonationRequestFields,
): Promise<DonationRequest> => {
  const data = await requestApiData("donation-requests", {
    method: "POST",
    body: fields,
  });

  return extractRequest(data);
};

export const updateDonationRequest = async (
  id: string,
  fields: Partial<DonationRequestFields>,
): Promise<DonationRequest> => {
  const data = await requestApiData(
    `donation-requests/${encodeURIComponent(id)}`,
    { method: "PATCH", body: fields },
  );

  return extractRequest(data);
};

export const deleteDonationRequest = async (id: string): Promise<string> => {
  const data = await requestApiData(
    `donation-requests/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );

  if (!isRecord(data) || typeof data.id !== "string") {
    throw invalidResponse("The server returned an invalid deletion response.");
  }

  return data.id;
};

export const updateDonationRequestStatus = async (
  id: string,
  status: DonationRequestStatus,
): Promise<DonationRequest> => {
  const data = await requestApiData(
    `donation-requests/${encodeURIComponent(id)}/status`,
    { method: "PATCH", body: { status } },
  );

  return extractRequest(data);
};

export const confirmDonationRequest = async (
  id: string,
): Promise<DonationRequest> => {
  const data = await requestApiData(
    `donation-requests/${encodeURIComponent(id)}/confirm-donation`,
    { method: "POST" },
  );

  return extractRequest(data);
};
