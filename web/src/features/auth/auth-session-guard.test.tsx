import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import AuthSessionGuard from "./auth-session-guard";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  useSession: vi.fn(),
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    useSession: mocks.useSession,
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: mocks.replace,
  }),
}));

describe("authentication session guard", () => {
  beforeEach(() => {
    mocks.replace.mockReset();
    mocks.useSession.mockReset();
    mocks.useSession.mockReturnValue({
      data: { session: {}, user: {} },
      error: null,
      isPending: false,
      isRefetching: false,
      refetch: vi.fn(),
    });
  });

  it("shows a loading state while the Better Auth session is being checked", () => {
    mocks.useSession.mockReturnValue({
      data: null,
      error: null,
      isPending: true,
      isRefetching: false,
      refetch: vi.fn(),
    });

    render(
      <AuthSessionGuard>
        <p>Private profile content</p>
      </AuthSessionGuard>,
    );

    expect(screen.getByLabelText("Checking your session")).toBeTruthy();
    expect(screen.queryByText("Private profile content")).toBeNull();
  });

  it("renders protected content when a Better Auth session exists", () => {
    render(
      <AuthSessionGuard>
        <p>Private profile content</p>
      </AuthSessionGuard>,
    );

    expect(screen.getByText("Private profile content")).toBeTruthy();
    expect(
      screen.queryByRole("navigation", { name: "Dashboard navigation" }),
    ).toBeNull();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("redirects an unauthenticated visitor to sign in", async () => {
    mocks.useSession.mockReturnValue({
      data: null,
      error: null,
      isPending: false,
      isRefetching: false,
      refetch: vi.fn(),
    });

    render(
      <AuthSessionGuard>
        <p>Private profile content</p>
      </AuthSessionGuard>,
    );

    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith("/login");
    });
    expect(screen.queryByText("Private profile content")).toBeNull();
  });

});
