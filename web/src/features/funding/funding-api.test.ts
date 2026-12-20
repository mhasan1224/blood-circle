import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiClientError } from "@/lib/api-client";
import {
  createFundingCheckout,
  getAdminFundingHistory,
  getOwnFundingHistory,
  getOwnFundingStatus,
  getPublicFundingSummary,
} from "./funding-api";

const mocks = vi.hoisted(() => ({
  requestApiData: vi.fn(),
}));

vi.mock("@/lib/api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api-client")>();
  return {
    ...actual,
    requestApiData: mocks.requestApiData,
  };
});

const validHistory = {
  fundings: [
    {
      id: "payment-1",
      amountMinor: 1250,
      currency: "USD",
      createdAt: "2026-12-01T10:00:00.000Z",
      paidAt: "2026-12-01T10:01:00.000Z",
    },
  ],
  pagination: { page: 1, limit: 10, totalItems: 1, totalPages: 1 },
};

describe("funding API", () => {
  beforeEach(() => {
    mocks.requestApiData.mockReset();
  });

  it("creates a checkout session with an integer amount only", async () => {
    mocks.requestApiData.mockResolvedValue({
      checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_123",
    });

    await expect(createFundingCheckout(1250)).resolves.toEqual({
      checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_123",
    });
    expect(mocks.requestApiData).toHaveBeenCalledWith(
      "fundings/checkout-session",
      { method: "POST", body: { amountMinor: 1250 } },
    );

    await createFundingCheckout(1250, "/dashboard/funding");
    expect(mocks.requestApiData).toHaveBeenCalledWith(
      "fundings/checkout-session",
      {
        method: "POST",
        body: { amountMinor: 1250, returnPath: "/dashboard/funding" },
      },
    );
  });

  it("loads the public verified funding total without authentication", async () => {
    mocks.requestApiData.mockResolvedValue({
      totalFunding: { amountMinor: 9750, currency: "USD" },
    });

    await expect(getPublicFundingSummary()).resolves.toEqual({
      totalFunding: { amountMinor: 9750, currency: "USD" },
    });
    expect(mocks.requestApiData).toHaveBeenCalledWith("fundings/summary", {
      authentication: "none",
      signal: undefined,
    });
  });

  it("rejects untrusted Checkout redirect URLs", async () => {
    mocks.requestApiData.mockResolvedValue({
      checkoutUrl: "https://attacker.example/fake-checkout",
    });

    await expect(createFundingCheckout(1250)).rejects.toBeInstanceOf(
      ApiClientError,
    );
  });

  it("loads own successful history with API pagination", async () => {
    mocks.requestApiData.mockResolvedValue(validHistory);

    await expect(getOwnFundingHistory(2, 5)).resolves.toEqual({
      ...validHistory,
      pagination: { page: 1, limit: 10, totalItems: 1, totalPages: 1 },
    });
    expect(mocks.requestApiData).toHaveBeenCalledWith("fundings/my?page=2&limit=5", {
      signal: undefined,
    });
  });

  it("uses the admin-only all-history endpoint for admins", async () => {
    mocks.requestApiData.mockResolvedValue(validHistory);

    await getAdminFundingHistory();

    expect(mocks.requestApiData).toHaveBeenCalledWith(
      "fundings?page=1&limit=10",
      { signal: undefined },
    );
  });

  it("rejects private or malformed fields in funding history", async () => {
    mocks.requestApiData.mockResolvedValue({
      ...validHistory,
      fundings: [
        {
          ...validHistory.fundings[0],
          userId: "private-user-id",
        },
      ],
    });

    await expect(getOwnFundingHistory()).rejects.toBeInstanceOf(ApiClientError);
  });

  it("checks webhook-backed payment status without asserting success locally", async () => {
    mocks.requestApiData.mockResolvedValue({ status: "pending" });

    await expect(getOwnFundingStatus("cs_test_123")).resolves.toBe("pending");
    expect(mocks.requestApiData).toHaveBeenCalledWith(
      "fundings/my/status?sessionId=cs_test_123",
      { signal: undefined },
    );
  });
});
