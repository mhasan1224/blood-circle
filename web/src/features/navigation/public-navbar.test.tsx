import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { UserProfile } from "@/features/users/user-profile-types";
import PublicNavbar from "./public-navbar";

const mocks = vi.hoisted(() => {
  let sessionState: { data: unknown; isPending: boolean } = {
    data: null,
    isPending: false,
  };

  return {
    getOwnUserProfile: vi.fn(),
    refresh: vi.fn(),
    replace: vi.fn(),
    setSessionState: (next: typeof sessionState) => {
      sessionState = next;
    },
    signOut: vi.fn(),
    toastError: vi.fn(),
    toastSuccess: vi.fn(),
    useSession: vi.fn(() => sessionState),
  };
});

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

vi.mock("next/image", async () => {
  const { createElement } = await import("react");

  return {
    default: ({
      alt,
      onError,
      src,
    }: {
      alt: string;
      onError?: React.ReactEventHandler<HTMLImageElement>;
      src: string;
    }) => createElement("img", { alt, onError, src }),
  };
});

vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
  },
}));

const profileFixture = (overrides: Partial<UserProfile> = {}): UserProfile => ({
  id: "profile-1",
  name: "Samira Hasan",
  email: "samira@example.com",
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

const authenticatedSession = {
  data: {
    session: { id: "session-1" },
    user: { id: "auth-user-1", name: "Samira Hasan" },
  },
  isPending: false,
};

const openAccountMenu = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole("button", { name: "Open account menu" }));
  return screen.findByRole("menu", { name: "Account options" });
};

describe("public navbar", () => {
  beforeEach(() => {
    mocks.setSessionState({ data: null, isPending: false });
    mocks.getOwnUserProfile.mockReset();
    mocks.getOwnUserProfile.mockResolvedValue(profileFixture());
    mocks.refresh.mockReset();
    mocks.replace.mockReset();
    mocks.signOut.mockReset();
    mocks.signOut.mockResolvedValue({
      data: { success: true },
      error: null,
    });
    mocks.toastError.mockReset();
    mocks.toastSuccess.mockReset();
    mocks.useSession.mockClear();
  });

  it("shows sign-in and registration links to unauthenticated visitors", () => {
    render(<PublicNavbar />);

    expect(screen.getByRole("link", { name: "Sign in" }).getAttribute("href")).toBe(
      "/login",
    );
    expect(
      screen
        .getByRole("link", { name: "Join Blood Circle" })
        .getAttribute("href"),
    ).toBe("/register");
    expect(mocks.getOwnUserProfile).not.toHaveBeenCalled();
  });

  it("links to public donor search from the main and mobile navigation", async () => {
    const user = userEvent.setup();
    render(<PublicNavbar />);

    expect(
      screen.getByRole("link", { name: "Search Donors" }).getAttribute("href"),
    ).toBe("/search-donors");

    await user.click(
      screen.getByRole("button", { name: "Open navigation menu" }),
    );
    const mobileNavigation = screen.getByRole("navigation", {
      name: "Mobile main navigation",
    });
    const searchLink = within(mobileNavigation).getByRole("link", {
      name: "Search Donors",
    });
    expect(searchLink.getAttribute("href")).toBe("/search-donors");
    await user.click(searchLink);
    expect(
      screen.queryByRole("navigation", { name: "Mobile main navigation" }),
    ).toBeNull();
  });

  it("links to the funding page from desktop and mobile navigation", async () => {
    const user = userEvent.setup();
    render(<PublicNavbar />);

    expect(
      screen.getByRole("link", { name: "Funding" }).getAttribute("href"),
    ).toBe("/funding");
    expect(
      screen.getByRole("link", { name: "How it works" }).getAttribute("href"),
    ).toBe("/#how-it-works");
    expect(
      screen.getByRole("link", { name: "Our approach" }).getAttribute("href"),
    ).toBe("/#our-approach");

    await user.click(
      screen.getByRole("button", { name: "Open navigation menu" }),
    );
    const mobileNavigation = screen.getByRole("navigation", {
      name: "Mobile main navigation",
    });
    const fundingLink = within(mobileNavigation).getByRole("link", {
      name: "Funding",
    });
    expect(fundingLink.getAttribute("href")).toBe("/funding");
    await user.click(fundingLink);
    expect(
      screen.queryByRole("navigation", { name: "Mobile main navigation" }),
    ).toBeNull();
  });

  it("shows a valid avatar and dashboard/profile options for authenticated users", async () => {
    const user = userEvent.setup();
    mocks.setSessionState(authenticatedSession);
    mocks.getOwnUserProfile.mockResolvedValue(
      profileFixture({ avatar: "https://i.ibb.co/example/avatar.jpg" }),
    );

    render(<PublicNavbar />);

    const avatar = await screen.findByRole("img", {
      name: "Profile avatar",
    });
    expect(avatar.querySelector("img")?.getAttribute("src")).toBe(
      "https://i.ibb.co/example/avatar.jpg",
    );
    const menu = await openAccountMenu(user);
    expect(within(menu).getByRole("menuitem", { name: "Dashboard" }).getAttribute(
      "href",
    )).toBe("/dashboard");
    expect(within(menu).getByRole("menuitem", { name: "Profile" }).getAttribute(
      "href",
    )).toBe("/dashboard/profile");
    expect(screen.queryByText("samira@example.com")).toBeNull();
  });

  it.each([
    ["missing", null],
    ["invalid", "http://i.ibb.co/example/avatar.jpg"],
    ["untrusted host", "https://example.com/avatar.jpg"],
  ])("shows initials when the avatar URL is %s", async (_label, avatar) => {
    mocks.setSessionState(authenticatedSession);
    mocks.getOwnUserProfile.mockResolvedValue(profileFixture({ avatar }));

    render(<PublicNavbar />);

    expect(await screen.findByText("SH")).toBeTruthy();
    expect(
      screen.getByRole("img", { name: "Profile initials SH" }).querySelector("img"),
    ).toBeNull();
  });

  it("falls back to initials when the remote avatar cannot load", async () => {
    mocks.setSessionState(authenticatedSession);
    mocks.getOwnUserProfile.mockResolvedValue(
      profileFixture({ avatar: "https://i.ibb.co/example/avatar.jpg" }),
    );

    render(<PublicNavbar />);
    const avatar = await screen.findByRole("img", { name: "Profile avatar" });
    const image = avatar.querySelector("img");
    expect(image).not.toBeNull();

    fireEvent.error(image as HTMLImageElement);

    expect(await screen.findByText("SH")).toBeTruthy();
  });

  it("announces session and profile loading states", async () => {
    mocks.setSessionState({ data: null, isPending: true });

    const { rerender } = render(<PublicNavbar />);
    expect(screen.getByText("Checking session…")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();

    mocks.setSessionState(authenticatedSession);
    mocks.getOwnUserProfile.mockReturnValue(new Promise(() => {}));
    rerender(<PublicNavbar />);

    expect(
      await screen.findByText("Loading your profile details."),
    ).toBeTruthy();
  });

  it("falls back to session initials when the profile request fails", async () => {
    mocks.setSessionState(authenticatedSession);
    mocks.getOwnUserProfile.mockRejectedValue(new Error("network failure"));

    render(<PublicNavbar />);

    expect(await screen.findByText("SH")).toBeTruthy();
    expect(
      await screen.findByText(
        "Profile details are unavailable; showing your session initials.",
      ),
    ).toBeTruthy();
  });

  it("signs out successfully, shows a toast, and returns to the public homepage", async () => {
    const user = userEvent.setup();
    mocks.setSessionState(authenticatedSession);

    render(<PublicNavbar />);
    const menu = await openAccountMenu(user);
    await user.click(within(menu).getByRole("menuitem", { name: "Sign out" }));

    await waitFor(() => {
      expect(mocks.signOut).toHaveBeenCalledTimes(1);
      expect(mocks.toastSuccess).toHaveBeenCalledWith("You're signed out.");
      expect(mocks.replace).toHaveBeenCalledWith("/");
      expect(mocks.refresh).toHaveBeenCalledTimes(1);
    });
  });

  it("shows an error toast when sign-out fails", async () => {
    const user = userEvent.setup();
    mocks.setSessionState(authenticatedSession);
    mocks.signOut.mockRejectedValueOnce(new Error("sign-out failure"));

    render(<PublicNavbar />);
    const menu = await openAccountMenu(user);
    await user.click(within(menu).getByRole("menuitem", { name: "Sign out" }));

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith(
        "We couldn't sign you out. Please try again.",
      );
    });
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("prevents duplicate sign-out requests", async () => {
    const user = userEvent.setup();
    let resolveSignOut!: (result: unknown) => void;
    mocks.setSessionState(authenticatedSession);
    mocks.signOut.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSignOut = resolve;
        }),
    );

    render(<PublicNavbar />);
    const menu = await openAccountMenu(user);
    const signOutButton = within(menu).getByRole("menuitem", {
      name: "Sign out",
    });
    await user.click(signOutButton);
    await user.click(signOutButton);

    expect(mocks.signOut).toHaveBeenCalledTimes(1);
    resolveSignOut({ data: { success: true }, error: null });
    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith("/");
    });
  });

  it("closes mobile navigation when a link is selected", async () => {
    const user = userEvent.setup();
    render(<PublicNavbar />);

    const toggle = screen.getByRole("button", {
      name: "Open navigation menu",
    });
    await user.click(toggle);

    const mobileNavigation = screen.getByRole("navigation", {
      name: "Mobile main navigation",
    });
    await user.click(
      within(mobileNavigation).getByRole("link", { name: "Sign in" }),
    );

    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(
      screen.queryByRole("navigation", { name: "Mobile main navigation" }),
    ).toBeNull();
  });

  it("closes the mobile menu on Escape and restores focus to its toggle", async () => {
    const user = userEvent.setup();
    render(<PublicNavbar />);

    const toggle = screen.getByRole("button", {
      name: "Open navigation menu",
    });
    await user.click(toggle);
    fireEvent.keyDown(window, { key: "Escape" });

    await waitFor(() => {
      expect(toggle.getAttribute("aria-expanded")).toBe("false");
      expect(document.activeElement).toBe(toggle);
    });
  });

  it("supports arrow-key navigation and Escape in the account menu", async () => {
    const user = userEvent.setup();
    mocks.setSessionState(authenticatedSession);
    render(<PublicNavbar />);

    const menu = await openAccountMenu(user);
    expect(document.activeElement).toBe(
      within(menu).getByRole("menuitem", { name: "Dashboard" }),
    );

    await user.keyboard("{End}");
    expect(document.activeElement).toBe(
      within(menu).getByRole("menuitem", { name: "Sign out" }),
    );
    await user.keyboard("{Escape}");

    const trigger = screen.getByRole("button", { name: "Open account menu" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(trigger);
  });
});
