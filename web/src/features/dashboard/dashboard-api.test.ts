import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiClientError, requestApiData } from "@/lib/api-client";
import { getDashboardStatistics } from "./dashboard-api";

vi.mock("@/lib/api-client", () => ({
  ApiClientError: class ApiClientError extends Error {
    status: number;

    constructor(message: string, status: number) {
      super(message);
      this.status = status;
    }
  },
  requestApiData: vi.fn(),
}));

describe("dashboard statistics API", () => {
  beforeEach(() => {
    vi.mocked(requestApiData).mockReset();
  });

  it("requests and validates the protected dashboard statistics response", async () => {
    vi.mocked(requestApiData).mockResolvedValue({
      totalUsers: 12,
      totalFunding: { amountMinor: 12550, currency: "USD" },
      totalDonationRequests: 7,
    });

    await expect(getDashboardStatistics()).resolves.toEqual({
      totalUsers: 12,
      totalFunding: { amountMinor: 12550, currency: "USD" },
      totalDonationRequests: 7,
    });
    expect(requestApiData).toHaveBeenCalledWith("analytics/dashboard", {
      signal: undefined,
    });
  });

  it("accepts funding being unavailable until verified payment records exist", async () => {
    vi.mocked(requestApiData).mockResolvedValue({
      totalUsers: 0,
      totalFunding: null,
      totalDonationRequests: 0,
    });

    await expect(getDashboardStatistics()).resolves.toEqual({
      totalUsers: 0,
      totalFunding: null,
      totalDonationRequests: 0,
    });
  });

  it("rejects malformed or non-USD statistics responses", async () => {
    vi.mocked(requestApiData).mockResolvedValue({
      totalUsers: -1,
      totalFunding: { amountMinor: 100, currency: "BDT" },
      totalDonationRequests: 0,
    });

    await expect(getDashboardStatistics()).rejects.toBeInstanceOf(
      ApiClientError,
    );
  });
});
