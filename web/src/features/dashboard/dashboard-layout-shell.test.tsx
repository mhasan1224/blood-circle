import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { UserProfile, UserRole } from "@/features/users/user-profile-types";
import DashboardLayoutShell from "./dashboard-layout-shell";

const mocks = vi.hoisted(() => ({
  getOwnUserProfile: vi.fn(),
  pathname: "/dashboard",
  refresh: vi.fn(),
  replace: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("@/features/users/user-profile-api", () => ({
  getOwnUserProfile: mocks.getOwnUserProfile,
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    signOut: mocks.signOut,
  },
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
  useRouter: () => ({
    refresh: mocks.refresh,
    replace: mocks.replace,
  }),
}));

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    onClick,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a
      href={href}
      {...props}
      onClick={(event) => {
        onClick?.(event);
        event.preventDefault();
      }}
    >
      {children}
    </a>
  ),
}));

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
  },
}));

const getProfile = (role: UserRole): UserProfile => ({
  id: "profile-1",
  name: "Samira Hasan",
  email: "samira@example.com",
  avatar: null,
  bloodGroup: "O+",
  district: "Dhaka",
  upazila: "Dhanmondi",
  role,
  status: "active",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
});

describe("dashboard layout shell", () => {
  beforeEach(() => {
    mocks.getOwnUserProfile.mockReset();
    mocks.pathname = "/dashboard";
    mocks.refresh.mockReset();
    mocks.replace.mockReset();
    mocks.signOut.mockReset();
    mocks.signOut.mockResolvedValue({
      data: { success: true },
      error: null,
    });
    mocks.getOwnUserProfile.mockResolvedValue(getProfile("donor"));
  });

  it("shows donor navigation and activates request details in the shared sidebar", async () => {
    mocks.pathname = "/dashboard/donation-requests/0123456789abcdef01234567";

    render(
      <DashboardLayoutShell>
        <p>Dashboard content</p>
      </DashboardLayoutShell>,
    );

    const navigation = await screen.findByRole("navigation", {
      name: "Dashboard navigation",
    });

    expect(
      within(navigation).getByRole("link", { name: "My requests" }).getAttribute(
        "aria-current",
      ),
    ).toBe("page");
    expect(
      within(navigation).getByRole("link", { name: "Create a request" }),
    ).toBeTruthy();
    expect(
      within(navigation).queryByRole("link", { name: "Manage requests" }),
    ).toBeNull();
  });

  it.each(["volunteer", "admin"] as const)(
    "shows request-management navigation for %s accounts only",
    async (role) => {
      mocks.getOwnUserProfile.mockResolvedValue(getProfile(role));
      mocks.pathname = "/dashboard/requests";

      render(
        <DashboardLayoutShell>
          <p>Dashboard content</p>
        </DashboardLayoutShell>,
      );

      const navigation = await screen.findByRole("navigation", {
        name: "Dashboard navigation",
      });

      expect(
        within(navigation).getByRole("link", { name: "Manage requests" }).getAttribute(
          "aria-current",
        ),
      ).toBe("page");
      expect(
        within(navigation).queryByRole("link", { name: "My requests" }),
      ).toBeNull();
      expect(
        within(navigation).queryByRole("link", { name: "Create a request" }),
      ).toBeNull();
      expect(
        within(navigation).getByRole("link", { name: "Funding" }).getAttribute(
          "href",
        ),
      ).toBe("/funding");
    },
  );

  it("shows All users only in the Admin sidebar", async () => {
    for (const role of ["donor", "volunteer", "admin"] as const) {
      mocks.getOwnUserProfile.mockResolvedValue(getProfile(role));
      const { unmount } = render(
        <DashboardLayoutShell>
          <p>Dashboard content</p>
        </DashboardLayoutShell>,
      );

      const navigation = await screen.findByRole("navigation", {
        name: "Dashboard navigation",
      });
      const allUsers = within(navigation).queryByRole("link", {
        name: "All users",
      });

      if (role === "admin") {
        expect(allUsers?.getAttribute("href")).toBe("/dashboard/all-users");
      } else {
        expect(allUsers).toBeNull();
      }

      unmount();
    }
  });

  it("shows Back to Website in the desktop sidebar", async () => {
    render(
      <DashboardLayoutShell>
        <p>Dashboard content</p>
      </DashboardLayoutShell>,
    );

    const link = await screen.findByRole("link", {
      name: "Back to Website",
    });

    expect(link.getAttribute("href")).toBe("/");
  });

  it("opens the mobile drawer, closes on Escape, and closes after navigation", async () => {
    const user = userEvent.setup();

    render(
      <DashboardLayoutShell>
        <p>Dashboard content</p>
      </DashboardLayoutShell>,
    );

    const menuButton = await screen.findByRole("button", {
      name: "Open dashboard navigation",
    });
    await user.click(menuButton);
    expect(menuButton.getAttribute("aria-expanded")).toBe("true");

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(menuButton.getAttribute("aria-expanded")).toBe("false");
    });

    await user.click(menuButton);
    const mobileSidebar = screen.getByLabelText("Mobile dashboard sidebar");
    const backToWebsite = within(mobileSidebar).getByRole("link", {
      name: "Back to Website",
    });
    expect(backToWebsite.getAttribute("href")).toBe("/");
    await user.click(backToWebsite);
    expect(menuButton.getAttribute("aria-expanded")).toBe("false");

    await user.click(menuButton);
    const reopenedSidebar = screen.getByLabelText("Mobile dashboard sidebar");
    await user.click(
      within(reopenedSidebar).getByRole("link", { name: "My requests" }),
    );
    expect(menuButton.getAttribute("aria-expanded")).toBe("false");
  });

  it("signs out from the shared dashboard navigation", async () => {
    const user = userEvent.setup();

    render(
      <DashboardLayoutShell>
        <p>Dashboard content</p>
      </DashboardLayoutShell>,
    );

    await user.click(
      await screen.findByRole("button", { name: "Sign out" }),
    );

    await waitFor(() => {
      expect(mocks.signOut).toHaveBeenCalledTimes(1);
      expect(mocks.replace).toHaveBeenCalledWith("/login");
      expect(mocks.refresh).toHaveBeenCalledTimes(1);
    });
  });
});
