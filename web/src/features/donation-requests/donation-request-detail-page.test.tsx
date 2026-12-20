import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { UserProfile, UserRole } from "@/features/users/user-profile-types";
import DonationRequestDetailPage from "./donation-request-detail-page";
import type { DonationRequest } from "./donation-request-types";

const mocks = vi.hoisted(() => ({
  confirmDonationRequest: vi.fn(),
  deleteDonationRequest: vi.fn(),
  getDonationRequest: vi.fn(),
  getOwnUserProfile: vi.fn(),
  replace: vi.fn(),
  updateDonationRequestStatus: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));

vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

vi.mock("@/features/users/user-profile-api", () => ({
  getOwnUserProfile: mocks.getOwnUserProfile,
}));

vi.mock("./donation-request-api", () => ({
  confirmDonationRequest: mocks.confirmDonationRequest,
  deleteDonationRequest: mocks.deleteDonationRequest,
  getDonationRequest: mocks.getDonationRequest,
  updateDonationRequestStatus: mocks.updateDonationRequestStatus,
}));

const profileFor = (
  overrides: Partial<UserProfile> & { role?: UserRole } = {},
): UserProfile => ({
  id: "profile-1",
  name: "Donor One",
  email: "donor1@example.com",
  avatar: null,
  bloodGroup: "O+",
  district: "Dhaka",
  upazila: "Dhanmondi",
  role: "donor",
  status: "active",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...overrides,
});

const pendingRequest = (
  overrides: Partial<DonationRequest> = {},
): DonationRequest => ({
  id: "0123456789abcdef01234567",
  requesterName: "Donor One",
  requesterEmail: "donor1@example.com",
  assignedDonor: null,
  recipientName: "Recipient Name",
  recipientDistrict: "Dhaka",
  recipientUpazila: "Dhanmondi",
  hospitalName: "City Hospital",
  fullAddress: "12 Example Road, Dhaka",
  bloodGroup: "O+",
  donationDate: "2027-01-15",
  donationTime: "10:30",
  requestMessage: "A patient urgently needs a blood donation.",
  status: "pending",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
  ...overrides,
});

describe("DonationRequestDetailPage self-confirmation guard", () => {
  beforeEach(() => {
    mocks.confirmDonationRequest.mockReset();
    mocks.deleteDonationRequest.mockReset();
    mocks.getDonationRequest.mockReset();
    mocks.getOwnUserProfile.mockReset();
    mocks.replace.mockReset();
    mocks.updateDonationRequestStatus.mockReset();
  });

  it("hides the donate confirmation button from the requester on their own pending request", async () => {
    mocks.getDonationRequest.mockResolvedValue(pendingRequest());
    mocks.getOwnUserProfile.mockResolvedValue(
      profileFor({ email: "donor1@example.com", role: "donor" }),
    );

    render(<DonationRequestDetailPage requestId="0123456789abcdef01234567" />);

    expect(await screen.findByText("Recipient Name")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "I can donate" })).toBeNull();
    expect(screen.getByRole("link", { name: "Edit request" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete request" })).toBeTruthy();
  });

  it("shows the donate confirmation button for another eligible donor", async () => {
    mocks.getDonationRequest.mockResolvedValue(pendingRequest());
    mocks.getOwnUserProfile.mockResolvedValue(
      profileFor({
        id: "profile-2",
        name: "Donor Two",
        email: "donor2@example.com",
        role: "donor",
      }),
    );

    render(<DonationRequestDetailPage requestId="0123456789abcdef01234567" />);

    expect(
      await screen.findByRole("button", { name: "I can donate" }),
    ).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Edit request" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete request" })).toBeNull();
  });

  it("shows the donate confirmation button and hides requester contact details for an eligible donor viewing a redacted pending request", async () => {
    const {
      requesterName: _requesterName,
      requesterEmail: _requesterEmail,
      ...redactedPending
    } = pendingRequest();
    void _requesterName;
    void _requesterEmail;

    mocks.getDonationRequest.mockResolvedValue(redactedPending);
    mocks.getOwnUserProfile.mockResolvedValue(
      profileFor({
        id: "profile-2",
        name: "Donor Two",
        email: "donor2@example.com",
        role: "donor",
      }),
    );

    render(<DonationRequestDetailPage requestId="0123456789abcdef01234567" />);

    expect(
      await screen.findByRole("button", { name: "I can donate" }),
    ).toBeTruthy();
    expect(screen.queryByText("donor1@example.com")).toBeNull();
    expect(
      screen.getByText("Contact details are shared after you confirm donation."),
    ).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Edit request" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete request" })).toBeNull();
  });

  it("keeps admin and volunteer actions without the donor confirm button", async () => {
    mocks.getDonationRequest.mockResolvedValue(pendingRequest());
    mocks.getOwnUserProfile.mockResolvedValue(
      profileFor({ id: "admin-1", email: "admin@example.com", role: "admin" }),
    );

    const { unmount } = render(
      <DonationRequestDetailPage requestId="0123456789abcdef01234567" />,
    );

    expect(
      await screen.findByRole("button", { name: "Mark in progress" }),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "I can donate" })).toBeNull();
    expect(screen.getByRole("button", { name: "Delete request" })).toBeTruthy();

    unmount();

    mocks.getOwnUserProfile.mockResolvedValue(
      profileFor({
        id: "vol-1",
        email: "volunteer@example.com",
        role: "volunteer",
      }),
    );

    render(<DonationRequestDetailPage requestId="0123456789abcdef01234567" />);

    expect(await screen.findByText("Recipient Name")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "I can donate" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Mark in progress" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete request" })).toBeNull();
  });
});
