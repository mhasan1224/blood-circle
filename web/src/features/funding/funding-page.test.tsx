import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { UserProfile } from "@/features/users/user-profile-types";
import FundingPage from "./funding-page";

const mocks = vi.hoisted(() => {
  let sessionState: { data: unknown; isPending: boolean } = {
    data: {
      session: { id: "session-1" },
      user: { id: "auth-user-1", name: "Samira Hasan" },
    },
    isPending: false,
  };

  return {
    createFundingCheckout: vi.fn(),
    getAdminFundingHistory: vi.fn(),
    getOwnFundingHistory: vi.fn(),
    getOwnFundingStatus: vi.fn(),
    getPublicFundingSummary: vi.fn(),
    getOwnUserProfile: vi.fn(),
    redirectToStripeCheckout: vi.fn(),
    setSessionState: (next: typeof sessionState) => {
      sessionState = next;
    },
    toastError: vi.fn(),
    toastSuccess: vi.fn(),
    useSession: vi.fn(() => sessionState),
  };
});

vi.mock("@/features/navigation/public-navbar", () => ({
  default: () => <nav aria-label="Public navigation">Public navbar</nav>,
}));

vi.mock("@/features/users/user-profile-api", () => ({
  getOwnUserProfile: mocks.getOwnUserProfile,
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: { useSession: mocks.useSession },
}));

vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
  },
}));

vi.mock("./funding-api", () => ({
  createFundingCheckout: mocks.createFundingCheckout,
  getAdminFundingHistory: mocks.getAdminFundingHistory,
  getOwnFundingHistory: mocks.getOwnFundingHistory,
  getOwnFundingStatus: mocks.getOwnFundingStatus,
  getPublicFundingSummary: mocks.getPublicFundingSummary,
}));

vi.mock("./funding-navigation", () => ({
  redirectToStripeCheckout: mocks.redirectToStripeCheckout,
}));

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const profileFixture = (role: UserProfile["role"] = "donor"): UserProfile => ({
  id: "profile-1",
  name: "Samira Hasan",
  email: "samira@example.com",
  avatar: null,
  bloodGroup: "O+",
  district: "Dhaka",
  upazila: "Dhamrai",
  role,
  status: "active",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
});

const history = {
  fundings: [
    {
      id: "payment-1",
      amountMinor: 1250,
      currency: "USD" as const,
      createdAt: "2026-12-01T10:00:00.000Z",
      paidAt: "2026-12-01T10:01:00.000Z",
    },
  ],
  pagination: { page: 1, limit: 10, totalItems: 1, totalPages: 1 },
};

describe("funding page", () => {
  beforeEach(() => {
    mocks.setSessionState({
      data: {
        session: { id: "session-1" },
        user: { id: "auth-user-1", name: "Samira Hasan" },
      },
      isPending: false,
    });
    mocks.createFundingCheckout.mockReset();
    mocks.getAdminFundingHistory.mockReset();
    mocks.getAdminFundingHistory.mockResolvedValue(history);
    mocks.getOwnFundingHistory.mockReset();
    mocks.getOwnFundingHistory.mockResolvedValue(history);
    mocks.getOwnFundingStatus.mockReset();
    mocks.getOwnFundingStatus.mockResolvedValue("pending");
    mocks.getPublicFundingSummary.mockReset();
    mocks.getPublicFundingSummary.mockResolvedValue({
      totalFunding: { amountMinor: 50000, currency: "USD" },
    });
    mocks.getOwnUserProfile.mockReset();
    mocks.getOwnUserProfile.mockResolvedValue(profileFixture());
    mocks.redirectToStripeCheckout.mockReset();
    mocks.toastError.mockReset();
    mocks.toastSuccess.mockReset();
    mocks.useSession.mockClear();
    window.history.replaceState({}, "", "/funding");
  });

  it("renders the USD contribution form and verified history", async () => {
    render(<FundingPage />);

    expect(
      await screen.findByRole("heading", { name: "Support Blood Circle" }),
    ).toBeTruthy();
    expect(screen.getByLabelText("Contribution amount (USD)")).toBeTruthy();
    expect(await screen.findByText("$500.00")).toBeTruthy();
    expect(await screen.findByText("$12.50")).toBeTruthy();
    expect(screen.getByText("Verified")).toBeTruthy();
    expect(mocks.getOwnFundingHistory).toHaveBeenCalledWith(1, 10, expect.any(AbortSignal));
  });

  it("validates amount locally and prevents an invalid Checkout request", async () => {
    const user = userEvent.setup();
    render(<FundingPage />);

    await user.type(await screen.findByLabelText("Contribution amount (USD)"), "0.49");
    await user.click(screen.getByRole("button", { name: "Continue to Stripe Checkout" }));

    expect(
      await screen.findByText("Enter an amount from $0.50 to $999,999.99 USD."),
    ).toBeTruthy();
    expect(mocks.createFundingCheckout).not.toHaveBeenCalled();
  });

  it("redirects to the Stripe URL after a valid amount", async () => {
    const user = userEvent.setup();
    mocks.createFundingCheckout.mockResolvedValue({
      checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_123",
    });
    render(<FundingPage />);

    await user.type(await screen.findByLabelText("Contribution amount (USD)"), "12.50");
    await user.click(screen.getByRole("button", { name: "Continue to Stripe Checkout" }));

    await waitFor(() => {
      expect(mocks.createFundingCheckout).toHaveBeenCalledWith(1250, "/funding");
      expect(mocks.redirectToStripeCheckout).toHaveBeenCalledWith(
        "https://checkout.stripe.com/c/pay/cs_test_123",
      );
    });
  });

  it("shows checkout errors and restores the form", async () => {
    const user = userEvent.setup();
    mocks.createFundingCheckout.mockRejectedValue(
      new Error("Checkout unavailable"),
    );
    render(<FundingPage />);

    await user.type(await screen.findByLabelText("Contribution amount (USD)"), "10");
    await user.click(screen.getByRole("button", { name: "Continue to Stripe Checkout" }));

    expect(await screen.findByText("Unable to load funding information. Please try again.")).toBeTruthy();
    expect(mocks.toastError).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Continue to Stripe Checkout" })).toBeTruthy();
  });

  it("shows pending status until the backend reports a webhook-confirmed result", async () => {
    window.history.replaceState(
      {},
      "",
      "/funding?session_id=cs_test_123",
    );

    render(<FundingPage />);

    expect(await screen.findByText("Payment is processing. We’ll update this page after Stripe confirms it.")).toBeTruthy();
    expect(mocks.getOwnFundingStatus).toHaveBeenCalledWith(
      "cs_test_123",
      expect.any(AbortSignal),
    );
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
  });

  it("shows an empty history state", async () => {
    mocks.getOwnFundingHistory.mockResolvedValue({
      fundings: [],
      pagination: { page: 1, limit: 10, totalItems: 0, totalPages: 0 },
    });

    render(<FundingPage />);

    expect(await screen.findByText("No verified contributions yet")).toBeTruthy();
  });

  it("shows a history error and supports retry", async () => {
    const user = userEvent.setup();
    mocks.getOwnFundingHistory
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce(history);

    render(<FundingPage />);

    expect(
      await screen.findByText("Unable to load funding information. Please try again."),
    ).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Retry history" }));
    expect(await screen.findByText("$12.50")).toBeTruthy();
  });

  it("loads all history only when the database profile role is admin", async () => {
    mocks.getOwnUserProfile.mockResolvedValue(profileFixture("admin"));

    render(<FundingPage />);

    expect(await screen.findByText("$12.50")).toBeTruthy();
    expect(mocks.getAdminFundingHistory).toHaveBeenCalledWith(1, 10, expect.any(AbortSignal));
    expect(mocks.getOwnFundingHistory).not.toHaveBeenCalled();
  });

  it("requires authentication before funding history or Checkout", async () => {
    mocks.setSessionState({ data: null, isPending: false });

    render(<FundingPage />);

    expect(await screen.findByRole("link", { name: "Sign in" })).toBeTruthy();
    expect(await screen.findByText("$500.00")).toBeTruthy();
    expect(mocks.getOwnFundingHistory).not.toHaveBeenCalled();
    expect(mocks.createFundingCheckout).not.toHaveBeenCalled();
  });

  it("hides PublicNavbar and sends /dashboard/funding returnPath in dashboard mode", async () => {
    const user = userEvent.setup();
    mocks.createFundingCheckout.mockResolvedValue({
      checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_dashboard",
    });

    render(<FundingPage returnPath="/dashboard/funding" showNavbar={false} />);

    expect(
      await screen.findByRole("heading", { name: "Support Blood Circle" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("navigation", { name: "Public navigation" }),
    ).toBeNull();

    await user.type(
      screen.getByLabelText("Contribution amount (USD)"),
      "15.00",
    );
    await user.click(
      screen.getByRole("button", { name: "Continue to Stripe Checkout" }),
    );

    await waitFor(() => {
      expect(mocks.createFundingCheckout).toHaveBeenCalledWith(
        1500,
        "/dashboard/funding",
      );
      expect(mocks.redirectToStripeCheckout).toHaveBeenCalledWith(
        "https://checkout.stripe.com/c/pay/cs_test_dashboard",
      );
    });
  });
});
