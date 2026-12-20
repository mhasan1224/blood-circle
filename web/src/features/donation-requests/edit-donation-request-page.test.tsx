import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { UserProfile } from "@/features/users/user-profile-types";
import type { DonationRequest } from "./donation-request-types";
import EditDonationRequestPage from "./edit-donation-request-page";

const mocks = vi.hoisted(() => ({
  getDonationRequest: vi.fn(),
  getOwnUserProfile: vi.fn(),
  replace: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  updateDonationRequest: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));

vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
  },
}));

vi.mock("@/features/users/user-profile-api", () => ({
  getOwnUserProfile: mocks.getOwnUserProfile,
}));

vi.mock("./donation-request-api", () => ({
  getDonationRequest: mocks.getDonationRequest,
  updateDonationRequest: mocks.updateDonationRequest,
}));

const ownerProfile: UserProfile = {
  id: "profile-1",
  name: "Donor One",
  email: "donor1@example.com",
  avatar: null,
  bloodGroup: "O+",
  district: "Dhaka",
  upazila: "Dhamrai",
  role: "donor",
  status: "active",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const legacyRequest: DonationRequest = {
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
  donationDate: "2999-12-31",
  donationTime: "10:30",
  requestMessage: "A patient urgently needs a blood donation.",
  status: "pending",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

describe("EditDonationRequestPage legacy location compatibility", () => {
  beforeEach(() => {
    mocks.getDonationRequest.mockReset();
    mocks.getOwnUserProfile.mockReset();
    mocks.replace.mockReset();
    mocks.toastError.mockReset();
    mocks.toastSuccess.mockReset();
    mocks.updateDonationRequest.mockReset();

    mocks.getOwnUserProfile.mockResolvedValue(ownerProfile);
    mocks.getDonationRequest.mockResolvedValue(legacyRequest);
    mocks.updateDonationRequest.mockResolvedValue(legacyRequest);
  });

  it("allows editing unrelated fields on a legacy-location request without submitting invalid location fields", async () => {
    const user = userEvent.setup();
    render(<EditDonationRequestPage requestId={legacyRequest.id} />);

    const hospitalInput = await screen.findByLabelText("Hospital name");
    expect(
      screen.getByText(/Current saved location: Dhanmondi, Dhaka\./),
    ).toBeTruthy();

    await user.clear(hospitalInput);
    await user.type(hospitalInput, "Updated Medical Center");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(mocks.updateDonationRequest).toHaveBeenCalledTimes(1);
    });

    const submittedPayload = mocks.updateDonationRequest.mock.calls[0]?.[1];
    expect(submittedPayload).toMatchObject({
      hospitalName: "Updated Medical Center",
    });
    expect(Object.hasOwn(submittedPayload, "recipientDistrict")).toBe(false);
    expect(Object.hasOwn(submittedPayload, "recipientUpazila")).toBe(false);
    expect(Object.hasOwn(submittedPayload, "divisionCode")).toBe(false);
  });

  it("updates a legacy location when the user selects a valid canonical district and upazila", async () => {
    const user = userEvent.setup();
    render(<EditDonationRequestPage requestId={legacyRequest.id} />);

    await screen.findByLabelText("Hospital name");
    await user.selectOptions(screen.getByLabelText("Upazila"), "BD30260014");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(mocks.updateDonationRequest).toHaveBeenCalledTimes(1);
    });

    const submittedPayload = mocks.updateDonationRequest.mock.calls[0]?.[1];
    expect(submittedPayload).toMatchObject({
      recipientDistrict: "Dhaka",
      recipientUpazila: "Dhamrai",
    });
    expect(Object.hasOwn(submittedPayload, "divisionCode")).toBe(false);
  });
});
