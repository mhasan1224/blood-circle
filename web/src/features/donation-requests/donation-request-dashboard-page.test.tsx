import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { UserProfile, UserRole } from "@/features/users/user-profile-types";
import DonationRequestDashboardPage from "./donation-request-dashboard-page";

const mocks = vi.hoisted(() => ({
  getAllDonationRequests: vi.fn(),
  getDashboardStatistics: vi.fn(),
  getOwnDonationRequests: vi.fn(),
  getOwnUserProfile: vi.fn(),
}));

vi.mock("@/features/users/user-profile-api", () => ({
  getOwnUserProfile: mocks.getOwnUserProfile,
}));

vi.mock("@/features/dashboard/dashboard-api", () => ({
  getDashboardStatistics: mocks.getDashboardStatistics,
}));

vi.mock("./donation-request-api", () => ({
  getAllDonationRequests: mocks.getAllDonationRequests,
  getOwnDonationRequests: mocks.getOwnDonationRequests,
}));

const profileFor = (role: UserRole): UserProfile => ({
  id: "profile-1",
  name: "Samira Hasan",
  email: "samira@example.com",
  avatar: null,
  bloodGroup: "O+",
  district: "Dhaka",
  upazila: "Dhamrai",
  role,
  status: "active",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
});

const statistics = {
  totalUsers: 124,
  totalFunding: { amountMinor: 123456, currency: "USD" as const },
  totalDonationRequests: 38,
};

describe("admin and volunteer dashboard overview", () => {
  beforeEach(() => {
    mocks.getAllDonationRequests.mockReset();
    mocks.getDashboardStatistics.mockReset();
    mocks.getOwnDonationRequests.mockReset();
    mocks.getOwnUserProfile.mockReset();
    mocks.getAllDonationRequests.mockResolvedValue({
      requests: [],
      pagination: { page: 1, limit: 3, totalItems: 0, totalPages: 0 },
    });
    mocks.getOwnDonationRequests.mockResolvedValue({
      requests: [],
      pagination: { page: 1, limit: 3, totalItems: 0, totalPages: 0 },
    });
    mocks.getDashboardStatistics.mockResolvedValue(statistics);
  });

  it.each(["admin", "volunteer"] as const)(
    "displays database statistics for %s accounts",
    async (role) => {
      mocks.getOwnUserProfile.mockResolvedValue(profileFor(role));

      render(<DonationRequestDashboardPage />);

      expect(await screen.findByText("Platform statistics")).toBeTruthy();
      expect(screen.getByText("Total Users")).toBeTruthy();
      expect(screen.getByText("124")).toBeTruthy();
      expect(screen.getByText("Total Funding")).toBeTruthy();
      expect(screen.getByText("$1,234.56")).toBeTruthy();
      expect(screen.getByText("Total Donation Requests")).toBeTruthy();
      expect(screen.getByText("38")).toBeTruthy();
      expect(mocks.getDashboardStatistics).toHaveBeenCalledTimes(1);
      expect(mocks.getAllDonationRequests).toHaveBeenCalledTimes(1);
    },
  );

  it("shows funding as unavailable instead of treating it as zero", async () => {
    mocks.getOwnUserProfile.mockResolvedValue(profileFor("admin"));
    mocks.getDashboardStatistics.mockResolvedValue({
      ...statistics,
      totalFunding: null,
    });

    render(<DonationRequestDashboardPage />);

    expect(await screen.findByText("Unavailable")).toBeTruthy();
    expect(
      screen.getByText("Verified payment records are not available yet."),
    ).toBeTruthy();
    expect(screen.queryByText("$0.00")).toBeNull();
  });

  it("leaves the donor dashboard outside platform analytics", async () => {
    mocks.getOwnUserProfile.mockResolvedValue(profileFor("donor"));

    render(<DonationRequestDashboardPage />);

    expect(await screen.findByText("No donation requests yet")).toBeTruthy();
    expect(mocks.getOwnDonationRequests).toHaveBeenCalledTimes(1);
    expect(mocks.getDashboardStatistics).not.toHaveBeenCalled();
    expect(screen.queryByText("Platform statistics")).toBeNull();
  });

  it("shows a retry state when analytics cannot be loaded", async () => {
    const user = userEvent.setup();
    mocks.getOwnUserProfile.mockResolvedValue(profileFor("volunteer"));
    mocks.getDashboardStatistics
      .mockRejectedValueOnce(new Error("network failure"))
      .mockResolvedValueOnce(statistics);

    render(<DonationRequestDashboardPage />);

    expect(await screen.findByText("Dashboard unavailable")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Platform statistics")).toBeTruthy();
    await waitFor(() => {
      expect(mocks.getDashboardStatistics).toHaveBeenCalledTimes(2);
    });
  });
});
