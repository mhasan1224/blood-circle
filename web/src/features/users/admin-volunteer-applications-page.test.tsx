import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AdminVolunteerApplicationsPage from "./admin-volunteer-applications-page";
import type { AdminVolunteerApplicationList } from "./user-profile-api";
import type { UserProfile } from "./user-profile-types";

const mocks = vi.hoisted(() => ({
  getAdminVolunteerApplications: vi.fn(),
  getOwnUserProfile: vi.fn(),
  reviewManagedVolunteerApplication: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("./user-profile-api", () => ({
  getAdminVolunteerApplications: mocks.getAdminVolunteerApplications,
  getOwnUserProfile: mocks.getOwnUserProfile,
  reviewManagedVolunteerApplication:
    mocks.reviewManagedVolunteerApplication,
}));

vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
  },
}));

const adminProfile: UserProfile = {
  id: "profile-admin",
  name: "Admin User",
  email: "admin@example.com",
  avatar: null,
  bloodGroup: null,
  district: null,
  upazila: null,
  role: "admin",
  status: "active",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const pendingApplicant: UserProfile = {
  id: "profile-donor",
  name: "Donor Applicant",
  email: "donor@example.com",
  avatar: null,
  bloodGroup: "O+",
  district: "Dhaka",
  upazila: "Dhanmondi",
  role: "donor",
  status: "active",
  volunteerApplication: {
    status: "pending",
    submittedAt: "2026-12-20T00:00:00.000Z",
    reviewedAt: null,
  },
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-12-20T00:00:00.000Z",
};

const applicationList = (
  applications: UserProfile[] = [pendingApplicant],
  page = 1,
  totalItems = 12,
): AdminVolunteerApplicationList => ({
  applications,
  pagination: {
    page,
    limit: 10,
    totalItems,
    totalPages: Math.ceil(totalItems / 10),
  },
});

describe("admin volunteer applications page", () => {
  beforeEach(() => {
    mocks.getOwnUserProfile.mockReset().mockResolvedValue(adminProfile);
    mocks.getAdminVolunteerApplications
      .mockReset()
      .mockResolvedValue(applicationList());
    mocks.reviewManagedVolunteerApplication
      .mockReset()
      .mockResolvedValue({ ...pendingApplicant, role: "volunteer" });
    mocks.toastError.mockReset();
    mocks.toastSuccess.mockReset();
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders pending applications, filters by status, and paginates", async () => {
    const user = userEvent.setup();
    mocks.getAdminVolunteerApplications.mockImplementation(
      async ({ page }: { page: number }) => applicationList([pendingApplicant], page),
    );
    render(<AdminVolunteerApplicationsPage />);

    expect(
      await screen.findByRole("heading", { name: "Volunteer applications" }),
    ).toBeTruthy();
    expect(await screen.findByText("Donor Applicant")).toBeTruthy();
    expect(screen.getByText("O+")).toBeTruthy();
    expect(screen.getByText("Dhaka, Dhanmondi")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => {
      expect(mocks.getAdminVolunteerApplications).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: "pending", page: 2, limit: 10 }),
      );
    });

    await user.selectOptions(
      screen.getByRole("combobox", {
        name: "Filter by application status",
      }),
      "rejected",
    );
    await waitFor(() => {
      expect(mocks.getAdminVolunteerApplications).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: "rejected", page: 1, limit: 10 }),
      );
    });

    await user.selectOptions(
      screen.getByRole("combobox", {
        name: "Filter by application status",
      }),
      "all",
    );
    await waitFor(() => {
      expect(mocks.getAdminVolunteerApplications).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: "all", page: 1, limit: 10 }),
      );
    });
  });

  it("approves a pending application after confirmation and reloads the list", async () => {
    const user = userEvent.setup();
    render(<AdminVolunteerApplicationsPage />);

    await screen.findByText("Donor Applicant");
    await user.click(
      screen.getByRole("button", { name: "Approve Donor Applicant" }),
    );

    await waitFor(() => {
      expect(mocks.reviewManagedVolunteerApplication).toHaveBeenCalledWith(
        "profile-donor",
        "approve",
      );
    });
    expect(window.confirm).toHaveBeenCalledWith(
      expect.stringContaining("Approve Donor Applicant's volunteer application?"),
    );
    await waitFor(() => {
      expect(mocks.toastSuccess).toHaveBeenCalledWith(
        "Donor Applicant's volunteer application has been approved.",
      );
    });
    await waitFor(() => {
      expect(mocks.getAdminVolunteerApplications).toHaveBeenCalledTimes(2);
    });
  });

  it("rejects a pending application after confirmation", async () => {
    const user = userEvent.setup();
    render(<AdminVolunteerApplicationsPage />);

    await screen.findByText("Donor Applicant");
    await user.click(
      screen.getByRole("button", { name: "Reject Donor Applicant" }),
    );

    await waitFor(() => {
      expect(mocks.reviewManagedVolunteerApplication).toHaveBeenCalledWith(
        "profile-donor",
        "reject",
      );
    });
    await waitFor(() => {
      expect(mocks.toastSuccess).toHaveBeenCalledWith(
        "Donor Applicant's volunteer application has been rejected.",
      );
    });
  });

  it("does not review when the confirmation is cancelled", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValueOnce(false);
    render(<AdminVolunteerApplicationsPage />);

    await screen.findByText("Donor Applicant");
    await user.click(
      screen.getByRole("button", { name: "Approve Donor Applicant" }),
    );

    expect(mocks.reviewManagedVolunteerApplication).not.toHaveBeenCalled();
  });

  it("shows a safe review error toast", async () => {
    const user = userEvent.setup();
    mocks.reviewManagedVolunteerApplication.mockRejectedValueOnce(
      new Error("private server detail"),
    );
    render(<AdminVolunteerApplicationsPage />);

    await screen.findByText("Donor Applicant");
    await user.click(
      screen.getByRole("button", { name: "Approve Donor Applicant" }),
    );

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith(
        "Unable to review the volunteer application. Please try again.",
      );
    });
    expect(mocks.toastError).not.toHaveBeenCalledWith(
      expect.stringContaining("private server detail"),
    );
  });

  it("denies non-admin accounts without fetching applications", async () => {
    mocks.getOwnUserProfile.mockResolvedValueOnce({
      ...pendingApplicant,
      volunteerApplication: undefined,
    });
    render(<AdminVolunteerApplicationsPage />);

    expect(await screen.findByText("Admin access required")).toBeTruthy();
    expect(mocks.getAdminVolunteerApplications).not.toHaveBeenCalled();
  });

  it("shows an empty state, load error retry, and hides review for non-pending rows", async () => {
    const user = userEvent.setup();
    mocks.getAdminVolunteerApplications
      .mockRejectedValueOnce(new Error("network failure"))
      .mockResolvedValueOnce(applicationList([]));
    render(<AdminVolunteerApplicationsPage />);

    expect(
      await screen.findByText(
        "We couldn't load volunteer applications",
      ),
    ).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByText("No volunteer applications found"),
    ).toBeTruthy();

    mocks.getAdminVolunteerApplications.mockResolvedValueOnce(
      applicationList([
        {
          ...pendingApplicant,
          volunteerApplication: {
            status: "approved",
            submittedAt: "2026-12-20T00:00:00.000Z",
            reviewedAt: "2026-12-21T00:00:00.000Z",
          },
          role: "volunteer",
        },
      ]),
    );
    await user.selectOptions(
      screen.getByRole("combobox", {
        name: "Filter by application status",
      }),
      "approved",
    );
    const region = await screen.findByRole("region", {
      name: "Volunteer applications",
    });
    expect(within(region).getByText("Donor Applicant")).toBeTruthy();
    expect(
      within(region).queryByRole("button", {
        name: "Approve Donor Applicant",
      }),
    ).toBeNull();
  });
});
