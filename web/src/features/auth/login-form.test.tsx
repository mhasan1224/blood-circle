import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import AuthSessionGuard from "./auth-session-guard";
import LoginForm from "./login-form";

const mocks = vi.hoisted(() => {
  let sessionData: unknown = null;

  return {
    clearSession: () => {
      sessionData = null;
    },
    getSession: vi.fn(),
    hydrateSession: vi.fn((session: unknown) => {
      sessionData = session;
    }),
    replace: vi.fn(),
    signInEmail: vi.fn(),
    toastError: vi.fn(),
    toastSuccess: vi.fn(),
    useSession: vi.fn(() => ({
      data: sessionData,
      error: null,
      isPending: false,
      isRefetching: false,
      refetch: vi.fn(),
    })),
  };
});

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    getSession: mocks.getSession,
    hydrateSession: mocks.hydrateSession,
    signIn: { email: mocks.signInEmail },
    useSession: mocks.useSession,
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));

vi.mock("sonner", () => ({
  toast: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
  },
}));

const fillLoginForm = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByLabelText("Email address"), "samira@example.com");
  await user.type(screen.getByLabelText("Password"), "example-password");
};

describe("login form", () => {
  beforeEach(() => {
    mocks.clearSession();
    mocks.getSession.mockReset();
    mocks.hydrateSession.mockClear();
    mocks.replace.mockReset();
    mocks.signInEmail.mockReset();
    mocks.toastError.mockReset();
    mocks.toastSuccess.mockReset();
    mocks.useSession.mockClear();
    mocks.signInEmail.mockResolvedValue({
      data: { token: null, user: {} },
      error: null,
    });
    mocks.getSession.mockResolvedValue({
      data: { session: {}, user: {} },
      error: null,
    });
  });

  it("verifies the authenticated session before navigating to the dashboard", async () => {
    const user = userEvent.setup();
    render(<LoginForm />);

    await fillLoginForm(user);
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(mocks.signInEmail).toHaveBeenCalledTimes(1);
    });
    const payload = mocks.signInEmail.mock.calls[0]?.[0] as
      | Record<string, unknown>
      | undefined;

    expect(payload?.email).toBe("samira@example.com");
    expect(typeof payload?.password).toBe("string");
    expect(mocks.getSession).toHaveBeenCalledTimes(1);
    expect(mocks.hydrateSession).toHaveBeenCalledWith({
      session: {},
      user: {},
    });
    expect(mocks.replace).toHaveBeenCalledWith("/dashboard");
  });

  it("hydrates a fresh session before the guard runs after logout", async () => {
    const user = userEvent.setup();

    function LoginSessionHarness() {
      const [path, setPath] = useState("/login");
      mocks.replace.mockImplementation((nextPath: string) => {
        setPath(nextPath);
      });

      return path === "/dashboard" ? (
        <AuthSessionGuard>
          <p>Protected profile content</p>
        </AuthSessionGuard>
      ) : (
        <LoginForm />
      );
    }

    render(<LoginSessionHarness />);
    await fillLoginForm(user);
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Protected profile content")).toBeTruthy();
    expect(mocks.hydrateSession).toHaveBeenCalledWith({
      session: {},
      user: {},
    });
    expect(mocks.replace).toHaveBeenCalledTimes(1);
    expect(mocks.replace).toHaveBeenCalledWith("/dashboard");
  });

  it("shows a safe invalid-credentials message", async () => {
    const user = userEvent.setup();
    mocks.signInEmail.mockResolvedValueOnce({
      data: null,
      error: { status: 401, message: "private provider detail" },
    });
    render(<LoginForm />);

    await fillLoginForm(user);
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith(
        "Email or password is incorrect.",
      );
    });
    expect(mocks.toastError).not.toHaveBeenCalledWith(
      expect.stringContaining("private provider detail"),
    );
    expect(mocks.getSession).not.toHaveBeenCalled();
  });

  it("handles login API failures without exposing provider details", async () => {
    const user = userEvent.setup();
    mocks.signInEmail.mockResolvedValueOnce({
      data: null,
      error: { status: 500, message: "private provider detail" },
    });
    render(<LoginForm />);

    await fillLoginForm(user);
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith(
        "We couldn't sign you in. Please try again.",
      );
    });
    expect(mocks.toastError).not.toHaveBeenCalledWith(
      expect.stringContaining("private provider detail"),
    );
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("prevents repeated login submissions while the request is pending", async () => {
    const user = userEvent.setup();
    let resolveSignIn!: (result: unknown) => void;
    mocks.signInEmail.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSignIn = resolve;
        }),
    );
    render(<LoginForm />);

    await fillLoginForm(user);
    const submit = screen.getByRole("button", { name: "Sign in" });
    await user.click(submit);
    await user.click(submit);

    expect(mocks.signInEmail).toHaveBeenCalledTimes(1);
    expect((submit as HTMLButtonElement).disabled).toBe(true);

    resolveSignIn({ data: { token: null, user: {} }, error: null });
    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith("/dashboard");
    });
  });

  it("supports showing and hiding the password", async () => {
    const user = userEvent.setup();
    render(<LoginForm />);

    const password = screen.getByLabelText("Password") as HTMLInputElement;
    expect(password.type).toBe("password");

    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(password.type).toBe("text");

    await user.click(screen.getByRole("button", { name: "Hide password" }));
    expect(password.type).toBe("password");
  });
});
