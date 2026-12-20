import { ApiClientError, requestApiData } from "@/lib/api-client";

export type FundingStatus = "pending" | "succeeded" | "failed" | "canceled";

export type FundingContribution = {
  id: string;
  amountMinor: number;
  currency: "USD";
  createdAt: string;
  paidAt: string;
};

export type FundingHistory = {
  fundings: FundingContribution[];
  pagination: {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
  };
};

export type FundingSummary = {
  totalFunding: {
    amountMinor: number;
    currency: "USD";
  };
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNonNegativeInteger = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isSafeInteger(value) &&
  value >= 0;

const isDateTime = (value: unknown): value is string =>
  typeof value === "string" &&
  value.includes("T") &&
  Number.isFinite(Date.parse(value));

const invalidResponse = (message: string) =>
  new ApiClientError(message, 502);

const parseFundingContribution = (value: unknown): FundingContribution => {
  if (
    !isRecord(value) ||
    Object.keys(value).sort().join(",") !==
      ["amountMinor", "createdAt", "currency", "id", "paidAt"].sort().join(",") ||
    typeof value.id !== "string" ||
    !isNonNegativeInteger(value.amountMinor) ||
    value.currency !== "USD" ||
    !isDateTime(value.createdAt) ||
    !isDateTime(value.paidAt)
  ) {
    throw invalidResponse("The server returned invalid funding history.");
  }

  return {
    id: value.id,
    amountMinor: value.amountMinor,
    currency: "USD",
    createdAt: value.createdAt,
    paidAt: value.paidAt,
  };
};

const parseFundingHistory = (value: unknown): FundingHistory => {
  if (
    !isRecord(value) ||
    !Array.isArray(value.fundings) ||
    !isRecord(value.pagination)
  ) {
    throw invalidResponse("The server returned invalid funding history.");
  }

  const { page, limit, totalItems, totalPages } = value.pagination;
  if (
    !isNonNegativeInteger(page) ||
    page < 1 ||
    !isNonNegativeInteger(limit) ||
    limit < 1 ||
    !isNonNegativeInteger(totalItems) ||
    !isNonNegativeInteger(totalPages)
  ) {
    throw invalidResponse("The server returned invalid funding pagination.");
  }

  return {
    fundings: value.fundings.map(parseFundingContribution),
    pagination: { page, limit, totalItems, totalPages },
  };
};

const parseCheckoutUrl = (value: unknown) => {
  if (!isRecord(value) || typeof value.checkoutUrl !== "string") {
    throw invalidResponse("The server returned an invalid Checkout URL.");
  }

  try {
    const url = new URL(value.checkoutUrl);
    if (
      url.protocol !== "https:" ||
      url.hostname !== "checkout.stripe.com" ||
      url.username ||
      url.password
    ) {
      throw new Error("Untrusted Checkout URL");
    }

    return url.href;
  } catch {
    throw invalidResponse("The server returned an invalid Checkout URL.");
  }
};

const parseFundingStatus = (value: unknown): FundingStatus => {
  if (
    !isRecord(value) ||
    (value.status !== "pending" &&
      value.status !== "succeeded" &&
      value.status !== "failed" &&
      value.status !== "canceled")
  ) {
    throw invalidResponse("The server returned an invalid funding status.");
  }

  return value.status;
};

const parseFundingSummary = (value: unknown): FundingSummary => {
  if (
    !isRecord(value) ||
    !isRecord(value.totalFunding) ||
    !isNonNegativeInteger(value.totalFunding.amountMinor) ||
    value.totalFunding.currency !== "USD"
  ) {
    throw invalidResponse("The server returned an invalid funding summary.");
  }

  return {
    totalFunding: {
      amountMinor: value.totalFunding.amountMinor,
      currency: "USD",
    },
  };
};

const getHistoryPath = (page: number, limit: number) => {
  const query = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  return `?${query.toString()}`;
};

export type FundingReturnPath = "/funding" | "/dashboard/funding";

export const createFundingCheckout = async (
  amountMinor: number,
  returnPath?: FundingReturnPath,
) => {
  const data = await requestApiData("fundings/checkout-session", {
    method: "POST",
    body: {
      amountMinor,
      ...(returnPath ? { returnPath } : {}),
    },
  });

  return { checkoutUrl: parseCheckoutUrl(data) };
};

export const getPublicFundingSummary = async (signal?: AbortSignal) => {
  const data = await requestApiData("fundings/summary", {
    authentication: "none",
    signal,
  });
  return parseFundingSummary(data);
};

export const getOwnFundingHistory = async (
  page = 1,
  limit = 10,
  signal?: AbortSignal,
) => {
  const data = await requestApiData(
    `fundings/my${getHistoryPath(page, limit)}`,
    { signal },
  );
  return parseFundingHistory(data);
};

export const getAdminFundingHistory = async (
  page = 1,
  limit = 10,
  signal?: AbortSignal,
) => {
  const data = await requestApiData(
    `fundings${getHistoryPath(page, limit)}`,
    { signal },
  );
  return parseFundingHistory(data);
};

export const getOwnFundingStatus = async (
  sessionId: string,
  signal?: AbortSignal,
) => {
  const query = new URLSearchParams({ sessionId });
  const data = await requestApiData(
    `fundings/my/status?${query.toString()}`,
    { signal },
  );
  return parseFundingStatus(data);
};
