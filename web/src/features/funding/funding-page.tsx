"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

import ThemedToaster from "@/components/themed-toaster";
import PublicNavbar from "@/features/navigation/public-navbar";
import { getOwnUserProfile } from "@/features/users/user-profile-api";
import { authClient } from "@/lib/auth-client";
import { ApiClientError } from "@/lib/api-client";
import {
  createFundingCheckout,
  getAdminFundingHistory,
  getOwnFundingHistory,
  getOwnFundingStatus,
  getPublicFundingSummary,
  type FundingContribution,
  type FundingHistory,
  type FundingReturnPath,
  type FundingSummary,
  type FundingStatus,
} from "./funding-api";
import { redirectToStripeCheckout } from "./funding-navigation";

const MIN_AMOUNT_MINOR = 50;
const MAX_AMOUNT_MINOR = 99_999_999;
const STATUS_POLL_INTERVAL_MS = 2_000;
const MAX_STATUS_POLL_ATTEMPTS = 30;

const getErrorMessage = (error: unknown) =>
  error instanceof ApiClientError
    ? error.message
    : "Unable to load funding information. Please try again.";

const parseUsdAmount = (value: string): number | null => {
  const normalized = value.trim();
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(normalized);

  if (!match) {
    return null;
  }

  const wholeDollars = Number(match[1]);
  const cents = Number((match[2] ?? "").padEnd(2, "0") || "0");
  const amountMinor = wholeDollars * 100 + cents;

  return Number.isSafeInteger(amountMinor) &&
    amountMinor >= MIN_AMOUNT_MINOR &&
    amountMinor <= MAX_AMOUNT_MINOR
    ? amountMinor
    : null;
};

const formatUsd = (amountMinor: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amountMinor / 100);

const formatDate = (value: string) =>
  new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(value));

const getSessionId = () => {
  if (typeof window === "undefined") {
    return null;
  }

  const sessionId = new URLSearchParams(window.location.search).get(
    "session_id",
  );

  return sessionId && /^cs_(?:test|live)_[A-Za-z0-9]+$/.test(sessionId)
    ? sessionId
    : null;
};

const subscribeToLocation = (callback: () => void) => {
  window.addEventListener("popstate", callback);
  return () => window.removeEventListener("popstate", callback);
};

const getServerSessionId = () => null;

function ContributionHistory({
  contributions,
  error,
  pagination,
  isLoading,
  onPageChange,
  onRetry,
}: {
  contributions: FundingContribution[];
  error: string | null;
  pagination: FundingHistory["pagination"] | null;
  isLoading: boolean;
  onPageChange: (page: number) => void;
  onRetry: () => void;
}) {
  return (
    <section
      aria-labelledby="funding-history-heading"
      className="mt-10"
    >
      <div className="mb-4">
        <h2
          className="text-xl font-semibold text-[#142B4A] dark:text-white"
          id="funding-history-heading"
        >
          Verified contributions
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Only contributions confirmed by Stripe webhooks are listed.
        </p>
      </div>
      {isLoading ? (
        <div
          aria-busy="true"
          aria-label="Loading funding history"
          className="h-36 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
          role="status"
        />
      ) : error ? (
        <div
          className="rounded-xl border border-rose-200 bg-white p-5 dark:border-rose-950 dark:bg-slate-900"
          role="alert"
        >
          <p className="text-sm text-slate-700 dark:text-slate-200">{error}</p>
          <button
            className="mt-4 min-h-10 rounded-lg bg-[#142B4A] px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B]"
            onClick={onRetry}
            type="button"
          >
            Retry history
          </button>
        </div>
      ) : contributions.length ? (
        <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {contributions.map((contribution) => (
            <li
              className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5"
              key={contribution.id}
            >
              <div>
                <p className="font-semibold text-[#142B4A] dark:text-white">
                  {formatUsd(contribution.amountMinor)}
                </p>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Confirmed {formatDate(contribution.paidAt)}
                </p>
              </div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                Verified
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-9 text-center dark:border-slate-700 dark:bg-slate-900">
          <h3 className="font-semibold">No verified contributions yet</h3>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Completed contributions will appear here after Stripe confirms them.
          </p>
        </div>
      )}
      {!isLoading && !error && pagination && pagination.totalPages > 1 ? (
        <nav
          aria-label="Funding history pages"
          className="mt-4 flex items-center justify-between gap-3"
        >
          <button
            className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700"
            disabled={pagination.page <= 1}
            onClick={() => onPageChange(pagination.page - 1)}
            type="button"
          >
            Previous
          </button>
          <p aria-live="polite" className="text-sm text-slate-600 dark:text-slate-300">
            Page {pagination.page} of {pagination.totalPages}
          </p>
          <button
            className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => onPageChange(pagination.page + 1)}
            type="button"
          >
            Next
          </button>
        </nav>
      ) : null}
    </section>
  );
}

export default function FundingPage({
  showNavbar = true,
  returnPath = "/funding",
}: {
  showNavbar?: boolean;
  returnPath?: FundingReturnPath;
} = {}) {
  const { data: session, isPending: isSessionPending } =
    authClient.useSession();
  const sessionUserId = session?.user?.id;
  const [amount, setAmount] = useState("");
  const [amountError, setAmountError] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [contributions, setContributions] = useState<FundingContribution[]>([]);
  const [historyPagination, setHistoryPagination] =
    useState<FundingHistory["pagination"] | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyRetry, setHistoryRetry] = useState(0);
  const [statusRetry, setStatusRetry] = useState(0);
  const [historyOwnerId, setHistoryOwnerId] = useState<string | null>(null);
  const [fundingSummary, setFundingSummary] =
    useState<FundingSummary | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const sessionId = useSyncExternalStore(
    subscribeToLocation,
    getSessionId,
    getServerSessionId,
  );
  const [statusState, setStatusState] = useState<{
    sessionId: string;
    status: FundingStatus | null;
    error: string | null;
  } | null>(null);
  const notifiedSessions = useRef(new Set<string>());

  useEffect(() => {
    const controller = new AbortController();
    const loadSummary = async () => {
      try {
        const summary = await getPublicFundingSummary(controller.signal);
        if (!controller.signal.aborted) {
          setFundingSummary(summary);
          setSummaryError(null);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setSummaryError(getErrorMessage(error));
        }
      }
    };

    void loadSummary();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const checkoutResult = new URLSearchParams(window.location.search).get(
      "checkout",
    );
    if (checkoutResult === "cancelled") {
      toast.error("Checkout was canceled. No contribution was recorded.");
    }
  }, []);

  useEffect(() => {
    if (isSessionPending || !sessionUserId) {
      return;
    }

    const controller = new AbortController();
    const loadHistory = async () => {
      try {
        const profile = await getOwnUserProfile(controller.signal);
        const result =
          profile.role === "admin"
            ? await getAdminFundingHistory(
                historyPage,
                10,
                controller.signal,
              )
            : await getOwnFundingHistory(
                historyPage,
                10,
                controller.signal,
              );

        if (!controller.signal.aborted) {
          setHistoryOwnerId(sessionUserId);
          setContributions(result.fundings);
          setHistoryPagination(result.pagination);
          setHistoryLoading(false);
          setHistoryError(null);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setHistoryOwnerId(sessionUserId);
          setHistoryError(getErrorMessage(error));
          setHistoryLoading(false);
        }
      }
    };

    void loadHistory();
    return () => controller.abort();
  }, [historyPage, historyRetry, isSessionPending, sessionUserId]);

  useEffect(() => {
    if (!sessionId || !sessionUserId) {
      return;
    }

    const controller = new AbortController();
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const checkStatus = async () => {
      try {
        const status = await getOwnFundingStatus(sessionId, controller.signal);
        if (controller.signal.aborted) {
          return;
        }

        setStatusState({ sessionId, status, error: null });
        if (status === "succeeded") {
          if (!notifiedSessions.current.has(sessionId)) {
            notifiedSessions.current.add(sessionId);
            toast.success("Your contribution has been verified.");
          }
          setHistoryLoading(true);
          setHistoryError(null);
          setHistoryRetry((current) => current + 1);
          return;
        }

        if (status === "pending" && attempts < MAX_STATUS_POLL_ATTEMPTS) {
          attempts += 1;
          timer = setTimeout(
            () => void checkStatus(),
            STATUS_POLL_INTERVAL_MS,
          );
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setStatusState({
            sessionId,
            status: null,
            error: getErrorMessage(error),
          });
        }
      }
    };

    void checkStatus();
    return () => {
      controller.abort();
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [sessionId, sessionUserId, statusRetry]);

  const currentStatusState =
    statusState?.sessionId === sessionId ? statusState : null;
  const checkoutStatus = currentStatusState?.status ?? null;
  const statusError = currentStatusState?.error ?? null;
  const visibleHistory =
    historyOwnerId === sessionUserId ? contributions : [];
  const visibleHistoryError =
    historyOwnerId === sessionUserId ? historyError : null;
  const visibleHistoryPagination =
    historyOwnerId === sessionUserId ? historyPagination : null;
  const visibleHistoryLoading =
    Boolean(sessionUserId) &&
    (historyLoading || historyOwnerId !== sessionUserId);
  const retryHistory = () => {
    setHistoryLoading(true);
    setHistoryError(null);
    setHistoryRetry((current) => current + 1);
  };
  const changeHistoryPage = (page: number) => {
    setHistoryLoading(true);
    setHistoryError(null);
    setHistoryPage(page);
  };

  const handleCheckout = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const amountMinor = parseUsdAmount(amount);
    if (amountMinor === null) {
      setAmountError("Enter an amount from $0.50 to $999,999.99 USD.");
      return;
    }

    setAmountError(null);
    setCheckoutError(null);
    setIsSubmitting(true);

    try {
      const { checkoutUrl } = await createFundingCheckout(
        amountMinor,
        returnPath,
      );
      redirectToStripeCheckout(checkoutUrl);
    } catch (error) {
      const message = getErrorMessage(error);
      setCheckoutError(message);
      toast.error(message);
      setIsSubmitting(false);
    }
  };

  const statusMessage =
    checkoutStatus === "pending"
      ? "Payment is processing. We’ll update this page after Stripe confirms it."
      : checkoutStatus === "failed" || checkoutStatus === "canceled"
        ? "This contribution was not completed. You can start another checkout."
        : null;

  return (
    <>
      <ThemedToaster />
      {showNavbar ? <PublicNavbar /> : null}
      <main className="min-h-screen bg-[#F4F7FA] px-4 py-10 text-slate-950 dark:bg-slate-950 dark:text-slate-50 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-5xl">
          <header className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B93645] dark:text-rose-300">
              Secure Stripe Checkout
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#142B4A] dark:text-white sm:text-4xl">
              Support Blood Circle
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Contributions are processed in USD through Stripe Checkout. Your
              card details are entered on Stripe and never stored by Blood
              Circle.
            </p>
          </header>

          <section
            aria-label="Verified Blood Circle funding total"
            className="mt-7 flex flex-wrap items-end justify-between gap-4 rounded-2xl bg-[#142B4A] p-6 text-white shadow-sm sm:p-7"
            aria-live="polite"
          >
            <div>
              <p className="text-sm font-medium text-white/75">
                Verified funding total
              </p>
              {fundingSummary ? (
                <p className="mt-2 text-3xl font-semibold">
                  {formatUsd(fundingSummary.totalFunding.amountMinor)}
                </p>
              ) : summaryError ? (
                <p className="mt-2 text-sm">{summaryError}</p>
              ) : (
                <p aria-busy="true" className="mt-2 animate-pulse text-2xl">
                  Loading…
                </p>
              )}
            </div>
            <p className="max-w-sm text-sm leading-6 text-white/75">
              This total includes only USD contributions verified by Stripe.
            </p>
          </section>

          {!isSessionPending && !sessionUserId ? (
            <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-semibold">Sign in to contribute</h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Funding contributions are linked to your authenticated account.
              </p>
              <Link
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#142B4A] px-5 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B]"
                href="/login"
              >
                Sign in
              </Link>
            </section>
          ) : isSessionPending ? (
            <div
              aria-busy="true"
              aria-label="Checking your session"
              className="mt-8 h-48 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              role="status"
            />
          ) : (
            <>
              {sessionId ? (
                <section
                  aria-live="polite"
                  className="mt-8 rounded-xl border border-blue-200 bg-blue-50 p-5 dark:border-blue-900 dark:bg-blue-950/40"
                  role={statusError ? "alert" : "status"}
                >
                  <h2 className="font-semibold">Contribution status</h2>
                  {checkoutStatus === "succeeded" ? (
                    <p className="mt-2 text-sm">
                      Stripe confirmed your contribution. It is included in
                      verified funding.
                    </p>
                  ) : statusMessage ? (
                    <p className="mt-2 text-sm">{statusMessage}</p>
                  ) : statusError ? (
                    <p className="mt-2 text-sm">{statusError}</p>
                  ) : (
                    <p className="mt-2 text-sm">
                      Checking with Blood Circle for Stripe confirmation…
                    </p>
                  )}
                  {checkoutStatus !== "succeeded" ? (
                    <button
                      className="mt-4 min-h-10 rounded-lg border border-[#142B4A] px-4 text-sm font-semibold text-[#142B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:border-slate-300 dark:text-white"
                      onClick={() => setStatusRetry((current) => current + 1)}
                      type="button"
                    >
                      Check payment status
                    </button>
                  ) : null}
                </section>
              ) : null}

              <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
                <section className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
                  <h2 className="text-xl font-semibold text-[#142B4A] dark:text-white">
                    Make a contribution
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                    Choose an amount in USD. The minimum contribution is $0.50.
                  </p>
                  <form className="mt-6 space-y-4" onSubmit={handleCheckout}>
                    <div>
                      <label
                        className="mb-2 block text-sm font-medium"
                        htmlFor="funding-amount"
                      >
                        Contribution amount (USD)
                      </label>
                      <div className="flex min-h-12 items-center rounded-lg border border-slate-300 bg-white px-3 focus-within:ring-2 focus-within:ring-[#E84D5B] dark:border-slate-700 dark:bg-slate-950">
                        <span
                          aria-hidden="true"
                          className="mr-2 text-slate-500"
                        >
                          $
                        </span>
                        <input
                          aria-describedby={
                            amountError
                              ? "funding-amount-error funding-amount-help"
                              : "funding-amount-help"
                          }
                          aria-invalid={Boolean(amountError)}
                          autoComplete="off"
                          className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none"
                          id="funding-amount"
                          inputMode="decimal"
                          onChange={(event) => {
                            setAmount(event.target.value);
                            setAmountError(null);
                          }}
                          placeholder="25.00"
                          value={amount}
                        />
                        <span className="ml-2 text-sm text-slate-500">USD</span>
                      </div>
                      {amountError ? (
                        <p
                          className="mt-2 text-sm text-rose-700 dark:text-rose-300"
                          id="funding-amount-error"
                          role="alert"
                        >
                          {amountError}
                        </p>
                      ) : null}
                      <p
                        className="mt-2 text-xs text-slate-500 dark:text-slate-400"
                        id="funding-amount-help"
                      >
                        Amounts are charged in integer cents by Stripe.
                      </p>
                    </div>
                    {checkoutError ? (
                      <p
                        className="text-sm text-rose-700 dark:text-rose-300"
                        role="alert"
                      >
                        {checkoutError}
                      </p>
                    ) : null}
                    <button
                      className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[#142B4A] px-5 text-sm font-semibold text-white transition hover:bg-[#1d3d65] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] disabled:cursor-wait disabled:opacity-60"
                      disabled={isSubmitting}
                      type="submit"
                    >
                      {isSubmitting
                        ? "Opening secure Checkout…"
                        : "Continue to Stripe Checkout"}
                    </button>
                  </form>
                </section>

                <ContributionHistory
                  contributions={visibleHistory}
                  error={visibleHistoryError}
                  isLoading={visibleHistoryLoading}
                  pagination={visibleHistoryPagination}
                  onPageChange={changeHistoryPage}
                  onRetry={retryHistory}
                />
              </div>
            </>
          )}
        </div>
      </main>
    </>
  );
}
