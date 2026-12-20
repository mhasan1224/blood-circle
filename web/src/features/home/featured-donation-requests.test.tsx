import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PublicDonationRequest } from "@/features/donation-requests/donation-request-types";
import FeaturedDonationRequests from "./featured-donation-requests";

const mocks = vi.hoisted(() => ({
  getPublicDonationRequests: vi.fn(),
  toastError: vi.fn(),
  useSession: vi.fn(),
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    useSession: mocks.useSession,
  },
}));

vi.mock("sonner", () => ({
  toast: {
    error: mocks.toastError,
  },
}));

vi.mock("@/features/donation-requests/donation-request-api", () => ({
  getPublicDonationRequests: mocks.getPublicDonationRequests,
}));

const sampleRequest = (
  id: string,
  bloodGroup: PublicDonationRequest["bloodGroup"],
): PublicDonationRequest => ({
  id,
  recipientDistrict: "Dhaka",
  recipientUpazila: "Dhamrai",
  bloodGroup,
  donationDate: "2027-01-15",
  donationTime: "10:30",
  status: "pending",
  createdAt: "2026-01-01T00:00:00.000Z",
});

describe("FeaturedDonationRequests", () => {
  beforeEach(() => {
    mocks.getPublicDonationRequests.mockReset();
    mocks.toastError.mockReset();
    mocks.useSession.mockReset();
    mocks.useSession.mockReturnValue({ data: null, isPending: false });
  });

  it("renders public pending requests without exposing requester PII", async () => {
    mocks.getPublicDonationRequests.mockResolvedValue({
      requests: [
        sampleRequest("req-1", "A+"),
        sampleRequest("req-2", "O+"),
        sampleRequest("req-3", "B-"),
      ],
      pagination: { page: 1, limit: 3, totalItems: 3, totalPages: 1 },
    });

    render(<FeaturedDonationRequests />);

    expect(
      (
        await screen.findAllByRole("link", {
          name: "Sign in to view details",
        })
      ).length,
    ).toBe(3);
    expect(screen.getByText("A+ blood")).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Browse all pending requests" })
        .getAttribute("href"),
    ).toBe("/donation-requests");
    expect(mocks.getPublicDonationRequests).toHaveBeenCalledWith({
      page: 1,
      limit: 3,
      signal: expect.any(AbortSignal),
    });
  });

  it("shows View details for authenticated users", async () => {
    mocks.useSession.mockReturnValue({
      data: { user: { id: "user-1" } },
      isPending: false,
    });
    mocks.getPublicDonationRequests.mockResolvedValue({
      requests: [sampleRequest("req-1", "AB+")],
      pagination: { page: 1, limit: 3, totalItems: 1, totalPages: 1 },
    });

    render(<FeaturedDonationRequests />);

    const link = await screen.findByRole("link", { name: "View details" });
    expect(link.getAttribute("href")).toBe("/dashboard/donation-requests/req-1");
  });

  it("renders empty state when there are no pending requests", async () => {
    mocks.getPublicDonationRequests.mockResolvedValue({
      requests: [],
      pagination: { page: 1, limit: 3, totalItems: 0, totalPages: 0 },
    });

    render(<FeaturedDonationRequests />);

    expect(
      await screen.findByText("No pending requests right now"),
    ).toBeTruthy();
  });

  it("shows error state with retry and toast when loading fails", async () => {
    const user = userEvent.setup();
    mocks.getPublicDonationRequests
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce({
        requests: [sampleRequest("req-1", "O-")],
        pagination: { page: 1, limit: 3, totalItems: 1, totalPages: 1 },
      });

    render(<FeaturedDonationRequests />);

    expect(
      await screen.findByText("Featured requests unavailable"),
    ).toBeTruthy();
    expect(mocks.toastError).toHaveBeenCalledWith(
      "Unable to load recent pending requests right now.",
    );

    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => {
      expect(screen.getByText("O- blood")).toBeTruthy();
    });
  });
});
