import { render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { UserProfile, UserRole } from "@/features/users/user-profile-types";
import ThemeProvider from "@/providers/theme-provider";
import DashboardLayout from "../layout";
import DashboardSettingsPage from "./page";

const mocks = vi.hoisted(() => ({
  getOwnUserProfile: vi.fn(),
  pathname: "/dashboard/settings",
  refresh: vi.fn(),
  replace: vi.fn(),
  signOut: vi.fn(),
  useSession: vi.fn(),
}));

vi.mock("@/features/users/user-profile-api", () => ({
  getOwnUserProfile: mocks.getOwnUserProfile,
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    signOut: mocks.signOut,
    useSession: mocks.useSession,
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

const installMatchMedia = () => {
  const mediaQueryList = {
    matches: false,
    media: "(prefers-color-scheme: dark)",
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  } as unknown as MediaQueryList;

  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn(() => mediaQueryList),
    writable: true,
  });
};

const renderSettingsRoute = () =>
  render(
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      disableTransitionOnChange
      enableColorScheme
      enableSystem
    >
      <DashboardLayout>
        <DashboardSettingsPage />
      </DashboardLayout>
    </ThemeProvider>,
  );

describe("dashboard settings route", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = "";
    document.documentElement.removeAttribute("style");

    mocks.getOwnUserProfile.mockReset();
    mocks.pathname = "/dashboard/settings";
    mocks.refresh.mockReset();
    mocks.replace.mockReset();
    mocks.signOut.mockReset();
    mocks.useSession.mockReset();

    mocks.useSession.mockReturnValue({
      data: { session: { id: "session-1" }, user: { id: "auth-user-1" } },
      error: null,
      isPending: false,
      isRefetching: false,
      refetch: vi.fn(),
    });
    mocks.getOwnUserProfile.mockResolvedValue(getProfile("donor"));
    mocks.signOut.mockResolvedValue({
      data: { success: true },
      error: null,
    });

    installMatchMedia();
  });

  it.each(["donor", "volunteer", "admin"] as const)(
    "renders Settings inside the dashboard for an authenticated %s",
    async (role) => {
      mocks.getOwnUserProfile.mockResolvedValue(getProfile(role));

      renderSettingsRoute();

      expect(
        await screen.findByRole("heading", { level: 1, name: "Settings" }),
      ).toBeTruthy();
      expect(
        screen.getByText("Manage your application preferences."),
      ).toBeTruthy();
      expect(
        screen.getByRole("heading", { name: "Appearance" }),
      ).toBeTruthy();
      expect(
        screen.getByText("Customize how Blood Circle looks on your device."),
      ).toBeTruthy();

      const themeGroup = screen.getByRole("radiogroup", {
        name: "Appearance",
      });

      expect(within(themeGroup).getAllByRole("radio")).toHaveLength(3);
      expect(
        within(themeGroup).getByRole("radio", { name: /^Light/ }),
      ).toBeTruthy();
      expect(
        within(themeGroup).getByRole("radio", { name: /^Dark/ }),
      ).toBeTruthy();
      expect(
        within(themeGroup).getByRole("radio", { name: /^System/ }),
      ).toBeTruthy();

      const navigation = screen.getByRole("navigation", {
        name: "Dashboard navigation",
      });
      const settingsLink = within(navigation).getByRole("link", {
        name: "Settings",
      });

      expect(settingsLink.getAttribute("href")).toBe("/dashboard/settings");
      expect(settingsLink.getAttribute("aria-current")).toBe("page");
      expect(
        screen.getByRole("button", { name: "Open donation assistant" }),
      ).toBeTruthy();

      expect(
        screen.queryByRole("navigation", { name: "Main navigation" }),
      ).toBeNull();
      expect(
        screen.queryByRole("link", { name: "Join Blood Circle" }),
      ).toBeNull();
    },
  );

  it.each([
    ["donor", "/dashboard/my-donation-requests"],
    ["volunteer", "/dashboard/requests"],
    ["admin", "/dashboard/all-users"],
  ] as const)(
    "shows the floating donation assistant for a %s on %s",
    async (role, pathname) => {
      mocks.getOwnUserProfile.mockResolvedValue(getProfile(role));
      mocks.pathname = pathname;

      render(
        <DashboardLayout>
          <p>Dashboard content</p>
        </DashboardLayout>,
      );

      expect(
        await screen.findByRole("button", {
          name: "Open donation assistant",
        }),
      ).toBeTruthy();
      expect(screen.getByText("Dashboard content")).toBeTruthy();
    },
  );

  it("redirects unauthenticated visitors to sign in without rendering Settings", async () => {
    mocks.useSession.mockReturnValue({
      data: null,
      error: null,
      isPending: false,
      isRefetching: false,
      refetch: vi.fn(),
    });

    renderSettingsRoute();

    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith("/login");
    });
    expect(
      screen.queryByRole("heading", { level: 1, name: "Settings" }),
    ).toBeNull();
    expect(
      screen.queryByRole("navigation", { name: "Dashboard navigation" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Open donation assistant" }),
    ).toBeNull();
  });
});
