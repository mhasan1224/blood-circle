import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AdminUserList } from "./user-profile-api";
import type { UserProfile } from "./user-profile-types";
import AdminUserManagementPage from "./admin-user-management-page";
import {
  getAdminUsers,
  promoteManagedUserRole,
  updateManagedUserStatus,
} from "./user-profile-api";

const mocks = vi.hoisted(() => ({
  getAdminUsers: vi.fn(),
  getOwnUserProfile: vi.fn(),
  promoteManagedUserRole: vi.fn(),
  updateManagedUserStatus: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("./user-profile-api", () => ({
  getAdminUsers: mocks.getAdminUsers,
  getOwnUserProfile: mocks.getOwnUserProfile,
  promoteManagedUserRole: mocks.promoteManagedUserRole,
  updateManagedUserStatus: mocks.updateManagedUserStatus,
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

const users: UserProfile[] = [
  {
    ...adminProfile,
    id: "profile-admin",
  },
  {
    ...adminProfile,
    id: "profile-donor",
    name: "Donor One",
    email: "donor@example.com",
    bloodGroup: "O+",
    district: "Dhaka",
    upazila: "Dhanmondi",
    role: "donor",
    status: "active",
  },
  {
    ...adminProfile,
    id: "profile-blocked",
    name: "Blocked Donor",
    email: "blocked@example.com",
    role: "donor",
    status: "blocked",
  },
  {
    ...adminProfile,
    id: "profile-volunteer",
    name: "Volunteer One",
    email: "volunteer@example.com",
    role: "volunteer",
    status: "active",
  },
];

const userList = (
  items: UserProfile[] = users,
  page = 1,
  totalItems = 24,
): AdminUserList => ({
  users: items,
  pagination: {
    page,
    limit: 10,
    totalItems,
    totalPages: Math.ceil(totalItems / 10),
  },
});

describe("admin user management page", () => {
  beforeEach(() => {
    mocks.getOwnUserProfile.mockReset().mockResolvedValue(adminProfile);
    mocks.getAdminUsers.mockReset().mockResolvedValue(userList());
    mocks.updateManagedUserStatus.mockReset().mockResolvedValue(users[1]);
    mocks.promoteManagedUserRole.mockReset().mockResolvedValue(users[1]);
    mocks.toastError.mockReset();
    mocks.toastSuccess.mockReset();
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the user list and applies filters and pagination", async () => {
    const user = userEvent.setup();
    mocks.getAdminUsers.mockImplementation(
      async ({ page: requestedPage }: { page: number }) =>
        userList(users, requestedPage),
    );

    render(<AdminUserManagementPage />);

    expect(await screen.findByRole("heading", { name: "All users" })).toBeTruthy();
    expect(await screen.findByText("Donor One")).toBeTruthy();
    expect(screen.getByText("Dhaka, Dhanmondi")).toBeTruthy();

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Filter by status" }),
      "blocked",
    );
    await waitFor(() => {
      expect(mocks.getAdminUsers).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: "blocked", page: 1, limit: 10 }),
      );
    });

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Filter by role" }),
      "donor",
    );
    await waitFor(() => {
      expect(mocks.getAdminUsers).toHaveBeenLastCalledWith(
        expect.objectContaining({
          status: "blocked",
          role: "donor",
          page: 1,
          limit: 10,
        }),
      );
    });

    await user.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => {
      expect(mocks.getAdminUsers).toHaveBeenLastCalledWith(
        expect.objectContaining({
          status: "blocked",
          role: "donor",
          page: 2,
          limit: 10,
        }),
      );
    });
  });

  it("confirms block and unblock actions and reports success", async () => {
    const user = userEvent.setup();
    render(<AdminUserManagementPage />);

    await user.click(
      await screen.findByRole("button", { name: "Block Donor One" }),
    );
    expect(window.confirm).toHaveBeenCalledWith(
      expect.stringContaining("block Donor One"),
    );
    await waitFor(() => {
      expect(updateManagedUserStatus).toHaveBeenCalledWith(
        "profile-donor",
        "blocked",
      );
      expect(mocks.toastSuccess).toHaveBeenCalledWith(
        "Donor One's account has been blocked.",
      );
    });

    await user.click(
      screen.getByRole("button", { name: "Unblock Blocked Donor" }),
    );
    await waitFor(() => {
      expect(updateManagedUserStatus).toHaveBeenCalledWith(
        "profile-blocked",
        "active",
      );
      expect(mocks.toastSuccess).toHaveBeenCalledWith(
        "Blocked Donor's account has been unblocked.",
      );
    });
  });

  it("shows failed-action errors through toast notifications", async () => {
    const user = userEvent.setup();
    mocks.updateManagedUserStatus.mockRejectedValueOnce(
      new Error("request rejected"),
    );

    render(<AdminUserManagementPage />);
    await user.click(
      await screen.findByRole("button", { name: "Block Donor One" }),
    );

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith(
        "Unable to update the account status. Please try again.",
      );
    });
  });

  it("promotes eligible users to admin and omits invalid role actions", async () => {
    const user = userEvent.setup();
    render(<AdminUserManagementPage />);

    const donorRow = await screen.findByRole("row", { name: /Donor One/ });
    expect(
      within(donorRow).queryByRole("button", {
        name: "Promote Donor One to volunteer",
      }),
    ).toBeNull();
    expect(
      within(donorRow).getByRole("button", {
        name: "Promote Donor One to admin",
      }),
    ).toBeTruthy();

    await user.click(
      within(donorRow).getByRole("button", {
        name: "Promote Donor One to admin",
      }),
    );
    await waitFor(() => {
      expect(promoteManagedUserRole).toHaveBeenCalledWith(
        "profile-donor",
        "admin",
      );
      expect(mocks.toastSuccess).toHaveBeenCalledWith(
        "Donor One is now an admin.",
      );
    });

    const volunteerRow = screen.getByRole("row", { name: /Volunteer One/ });
    expect(
      within(volunteerRow).queryByRole("button", {
        name: "Promote Volunteer One to volunteer",
      }),
    ).toBeNull();
    expect(
      within(volunteerRow).getByRole("button", {
        name: "Promote Volunteer One to admin",
      }),
    ).toBeTruthy();

    const adminRow = screen.getByRole("row", { name: /Admin User/ });
    expect(
      within(adminRow).queryByRole("button", { name: /Promote/ }),
    ).toBeNull();
    expect(
      (
        within(adminRow).getByRole("button", {
          name: "Block Admin User",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it("shows loading, empty, and retry states", async () => {
    let resolveProfile!: (profile: UserProfile) => void;
    mocks.getOwnUserProfile.mockReturnValueOnce(
      new Promise<UserProfile>((resolve) => {
        resolveProfile = resolve;
      }),
    );
    mocks.getAdminUsers.mockResolvedValueOnce(userList([], 1, 0));

    render(<AdminUserManagementPage />);
    expect(screen.getByLabelText("Loading users")).toBeTruthy();
    resolveProfile(adminProfile);

    expect(await screen.findByText("No users found")).toBeTruthy();
    expect(mocks.getAdminUsers).toHaveBeenCalledTimes(1);

    mocks.getAdminUsers
      .mockRejectedValueOnce(new Error("network failure"))
      .mockResolvedValueOnce(userList());
    fireEvent.change(screen.getByRole("combobox", { name: "Filter by role" }), {
      target: { value: "donor" },
    });
    expect(
      await screen.findByRole("heading", { name: "We couldn't load users" }),
    ).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Donor One")).toBeTruthy();
  });

  it("shows an access-denied state without requesting the admin user list", async () => {
    mocks.getOwnUserProfile.mockResolvedValue({
      ...adminProfile,
      role: "donor",
    });

    render(<AdminUserManagementPage />);

    expect(
      await screen.findByRole("heading", { name: "Admin access required" }),
    ).toBeTruthy();
    expect(getAdminUsers).not.toHaveBeenCalled();
  });
});
