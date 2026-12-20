import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import DonationRequestListPage from "./donation-request-list-page";
import type {
  DonationRequest,
  PublicDonationRequest,
} from "./donation-request-types";

const mocks = vi.hoisted(() => ({
  getAllDonationRequests: vi.fn(),
  getOwnDonationRequests: vi.fn(),
  getPublicDonationRequests: vi.fn(),
  useSession: vi.fn(),
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    useSession: mocks.useSession,
  },
}));

vi.mock("sonner", () => ({
  Toaster: () => null,
}));

vi.mock("./donation-request-api", () => ({
  getAllDonationRequests: mocks.getAllDonationRequests,
  getOwnDonationRequests: mocks.getOwnDonationRequests,
  getPublicDonationRequests: mocks.getPublicDonationRequests,
}));

const publicRequest: PublicDonationRequest = {
  id: "0123456789abcdef01234567",
  recipientDistrict: "Dhaka",
  recipientUpazila: "Dhanmondi",
  bloodGroup: "A+",
  donationDate: "2027-01-15",
  donationTime: "10:30",
  status: "pending",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const ownRequest: DonationRequest = {
  id: "0123456789abcdef01234568",
  requesterName: "Donor One",
  requesterEmail: "donor1@example.com",
  assignedDonor: null,
  recipientName: "Recipient Name",
  recipientDistrict: "Dhaka",
  recipientUpazila: "Dhanmondi",
  hospitalName: "City Hospital",
  fullAddress: "12 Example Road, Dhaka",
  bloodGroup: "A+",
  donationDate: "2027-01-15",
  donationTime: "10:30",
  requestMessage: "A patient urgently needs a blood donation.",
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

describe("DonationRequestListPage", () => {
  beforeEach(() => {
    mocks.getAllDonationRequests.mockReset();
    mocks.getOwnDonationRequests.mockReset();
    mocks.getPublicDonationRequests.mockReset();
    mocks.useSession.mockReset();
  });

  it("shows View details for authenticated users on the public list without exposing requester PII", async () => {
    mocks.useSession.mockReturnValue({
      data: { user: { id: "donor-two" } },
      isPending: false,
    });
    const secondPublicRequest: PublicDonationRequest = {
      ...publicRequest,
      id: "0123456789abcdef01234569",
      bloodGroup: "B+",
    };
    mocks.getPublicDonationRequests.mockResolvedValue({
      requests: [publicRequest, secondPublicRequest],
      pagination: { ...pagination, totalItems: 2 },
    });

    render(<DonationRequestListPage mode="public" />);

    const links = await screen.findAllByRole("link", { name: "View details" });

    expect(links).toHaveLength(2);
    expect(links[0]?.getAttribute("href")).toBe(
      `/dashboard/donation-requests/${publicRequest.id}`,
    );
    expect(links[1]?.getAttribute("href")).toBe(
      `/dashboard/donation-requests/${secondPublicRequest.id}`,
    );
    expect(screen.getAllByText("Pending blood request")).toHaveLength(2);
    expect(screen.queryByText("Sign in to view details")).toBeNull();
    expect(screen.queryByText("donor1@example.com")).toBeNull();
    expect(mocks.useSession).toHaveBeenCalledTimes(2);
  });

  it("shows Sign in to view details for unauthenticated users on the public list", async () => {
    mocks.useSession.mockReturnValue({
      data: null,
      isPending: false,
    });
    mocks.getPublicDonationRequests.mockResolvedValue({
      requests: [publicRequest],
      pagination,
    });

    render(<DonationRequestListPage mode="public" />);

    const link = await screen.findByRole("link", {
      name: "Sign in to view details",
    });

    expect(link.getAttribute("href")).toBe(
      `/dashboard/donation-requests/${publicRequest.id}`,
    );
    expect(
      screen.getByText("Recipient details shared after sign in"),
    ).toBeTruthy();
  });

  it("renders own requests with View request and never I can donate on the list card", async () => {
    mocks.useSession.mockReturnValue({
      data: { user: { id: "donor-one" } },
      isPending: false,
    });
    mocks.getOwnDonationRequests.mockResolvedValue({
      requests: [ownRequest],
      pagination,
    });

    render(<DonationRequestListPage mode="mine" />);

    const link = await screen.findByRole("link", { name: "View request" });

    expect(link.getAttribute("href")).toBe(
      `/dashboard/donation-requests/${ownRequest.id}`,
    );
    expect(screen.getByText("Recipient Name")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /I can donate/i })).toBeNull();
    expect(mocks.getOwnDonationRequests).toHaveBeenCalledTimes(1);
    expect(mocks.getPublicDonationRequests).not.toHaveBeenCalled();
    expect(mocks.getAllDonationRequests).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Filter by status"), {
      target: { value: "done" },
    });

    await screen.findByRole("link", { name: "View request" });
    expect(mocks.getOwnDonationRequests).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: "done", page: 1, limit: 10 }),
    );
    expect(mocks.getPublicDonationRequests).not.toHaveBeenCalled();
    expect(mocks.getAllDonationRequests).not.toHaveBeenCalled();
  });

  it("omits the public brand header when showBrand is false in dashboard browse mode", async () => {
    mocks.useSession.mockReturnValue({
      data: { user: { id: "donor-two" } },
      isPending: false,
    });
    mocks.getPublicDonationRequests.mockResolvedValue({
      requests: [publicRequest],
      pagination,
    });

    render(<DonationRequestListPage mode="public" showBrand={false} />);

    await screen.findByRole("link", { name: "View details" });
    expect(screen.queryByText("Blood Circle")).toBeNull();
  });
});
