import { beforeEach, describe, expect, it, vi } from "vitest";

import type { DonationRequestFields } from "./donation-request-types";

const mocks = vi.hoisted(() => ({
  requestApiData: vi.fn(),
}));

vi.mock("@/lib/api-client", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/api-client")>();

  return {
    ...actual,
    requestApiData: mocks.requestApiData,
  };
});

import { ApiClientError } from "@/lib/api-client";
import {
  createDonationRequest,
  getDonationRequest,
  getPublicDonationRequests,
  getOwnDonationRequests,
} from "./donation-request-api";

const requestFields: DonationRequestFields = {
  recipientName: "Recipient Name",
  recipientDistrict: "Dhaka",
  recipientUpazila: "Dhanmondi",
  hospitalName: "City Hospital",
  fullAddress: "12 Example Road, Dhaka",
  bloodGroup: "O+",
  donationDate: "2027-01-15",
  donationTime: "10:30",
  requestMessage: "A patient urgently needs a blood donation.",
};

const validRequest = {
  id: "0123456789abcdef01234567",
  requesterName: "Donor One",
  requesterEmail: "donor@example.com",
  assignedDonor: null,
  ...requestFields,
  status: "pending",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

const pagination = {
  page: 1,
  limit: 10,
  totalItems: 1,
  totalPages: 1,
};

describe("donation request API", () => {
  beforeEach(() => {
    mocks.requestApiData.mockReset();
  });

  it("loads the public listing without requiring a session JWT", async () => {
    mocks.requestApiData.mockResolvedValue({
      requests: [
        {
          id: "0123456789abcdef01234567",
          recipientDistrict: "Dhaka",
          recipientUpazila: "Dhanmondi",
          bloodGroup: "O+",
          donationDate: "2027-01-15",
          donationTime: "10:30",
          status: "pending",
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      pagination,
    });

    const result = await getPublicDonationRequests({ page: 1, limit: 10 });

    expect(mocks.requestApiData).toHaveBeenCalledWith(
      "donation-requests/public?page=1&limit=10",
      { authentication: "none", signal: undefined },
    );
    expect(result.requests).toHaveLength(1);
    expect(result.requests[0]?.status).toBe("pending");
  });

  it("submits only editable request fields", async () => {
    mocks.requestApiData.mockResolvedValue({ request: validRequest });

    await createDonationRequest(requestFields);

    expect(mocks.requestApiData).toHaveBeenCalledWith(
      "donation-requests",
      { method: "POST", body: requestFields },
    );
  });

  it("parses assigned donor identity only from private request responses", async () => {
    mocks.requestApiData.mockResolvedValue({
      requests: [
        {
          ...validRequest,
          assignedDonor: {
            id: "assigned-id",
            name: "Assigned Donor",
            email: "assigned@example.com",
          },
        },
      ],
      pagination,
    });

    await expect(
      getOwnDonationRequests({ limit: 1 }),
    ).resolves.toMatchObject({
      requests: [
        {
          assignedDonor: {
            id: "assigned-id",
            name: "Assigned Donor",
            email: "assigned@example.com",
          },
        },
      ],
    });
  });

  it("rejects malformed and privacy-violating responses safely", async () => {
    mocks.requestApiData.mockResolvedValue({
      requests: [
        {
          ...validRequest,
          requesterId: "internal-auth-identity",
        },
      ],
      pagination,
    });

    await expect(getOwnDonationRequests()).rejects.toMatchObject({
      name: "ApiClientError",
      status: 502,
      message: "The server returned an invalid donation request.",
    });

    mocks.requestApiData.mockResolvedValue({
      requests: [
        {
          id: "0123456789abcdef01234567",
          requesterEmail: "private@example.com",
          recipientDistrict: "Dhaka",
          recipientUpazila: "Dhanmondi",
          bloodGroup: "O+",
          donationDate: "2027-01-15",
          donationTime: "10:30",
          status: "pending",
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      pagination,
    });

    await expect(getPublicDonationRequests()).rejects.toBeInstanceOf(
      ApiClientError,
    );
    expect(mocks.requestApiData.mock.calls[0]?.[0]).toBe(
      "donation-requests/my?page=1&limit=10",
    );
  });

  it("parses redacted pending request details for eligible donors and rejects redacted non-pending details", async () => {
    const redactedPending = {
      id: validRequest.id,
      assignedDonor: null,
      ...requestFields,
      status: "pending",
      createdAt: validRequest.createdAt,
      updatedAt: validRequest.updatedAt,
    };
    mocks.requestApiData.mockResolvedValue({ request: redactedPending });

    await expect(getDonationRequest(validRequest.id)).resolves.toEqual(
      redactedPending,
    );

    mocks.requestApiData.mockResolvedValue({
      request: { ...redactedPending, status: "inprogress" },
    });

    await expect(getDonationRequest(validRequest.id)).rejects.toMatchObject({
      name: "ApiClientError",
      status: 502,
    });
  });
});
