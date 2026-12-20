import { ApiClientError, requestApiData } from "@/lib/api-client";

export type DashboardStatistics = {
  totalUsers: number;
  totalFunding: {
    amountMinor: number;
    currency: "USD";
  } | null;
  totalDonationRequests: number;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNonNegativeSafeInteger = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isSafeInteger(value) &&
  value >= 0;

const invalidResponse = () =>
  new ApiClientError("The server returned invalid dashboard statistics.", 502);

const parseDashboardStatistics = (value: unknown): DashboardStatistics => {
  if (
    !isRecord(value) ||
    !isNonNegativeSafeInteger(value.totalUsers) ||
    !isNonNegativeSafeInteger(value.totalDonationRequests)
  ) {
    throw invalidResponse();
  }

  if (value.totalFunding === null) {
    return {
      totalUsers: value.totalUsers,
      totalFunding: null,
      totalDonationRequests: value.totalDonationRequests,
    };
  }

  if (
    !isRecord(value.totalFunding) ||
    !isNonNegativeSafeInteger(value.totalFunding.amountMinor) ||
    value.totalFunding.currency !== "USD"
  ) {
    throw invalidResponse();
  }

  return {
    totalUsers: value.totalUsers,
    totalFunding: {
      amountMinor: value.totalFunding.amountMinor,
      currency: "USD",
    },
    totalDonationRequests: value.totalDonationRequests,
  };
};

export const getDashboardStatistics = async (
  signal?: AbortSignal,
): Promise<DashboardStatistics> => {
  const data = await requestApiData("analytics/dashboard", { signal });
  return parseDashboardStatistics(data);
};
