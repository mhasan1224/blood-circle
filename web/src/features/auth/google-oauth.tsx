"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { authClient } from "@/lib/auth-client";

export type GoogleAuthFlow = "sign-in" | "registration";

const GOOGLE_AUTH_MESSAGES: Record<
  GoogleAuthFlow,
  { error: string; cancelled: string }
> = {
  "sign-in": {
    error: "We couldn't sign in with Google. Please try again.",
    cancelled:
      "Google sign-in was cancelled. You can try again or use your email and password.",
  },
  registration: {
    error: "We couldn't sign up with Google. Please try again.",
    cancelled:
      "Google sign-up was cancelled. You can try again or use the email registration form.",
  },
};

const GOOGLE_AUTH_ERROR_PATH: Record<GoogleAuthFlow, string> = {
  "sign-in": "/login",
  registration: "/register",
};

export function useGoogleOAuth(flow: GoogleAuthFlow) {
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false);
  const requestInFlight = useRef(false);
  const abortController = useRef<AbortController | null>(null);

  useEffect(() => {
    const oauthError = new URLSearchParams(window.location.search).get("error");

    if (!oauthError) {
      return;
    }

    const messages = GOOGLE_AUTH_MESSAGES[flow];
    toast.error(
      oauthError === "access_denied" ? messages.cancelled : messages.error,
    );
  }, [flow]);

  useEffect(
    () => () => {
      abortController.current?.abort();
    },
    [],
  );

  const startGoogleOAuth = useCallback(async () => {
    if (requestInFlight.current) {
      return;
    }

    requestInFlight.current = true;
    setIsGoogleSubmitting(true);
    const controller = new AbortController();
    abortController.current = controller;

    try {
      const origin = window.location.origin;
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: `${origin}/dashboard`,
        newUserCallbackURL: `${origin}/dashboard/profile`,
        errorCallbackURL: `${origin}${GOOGLE_AUTH_ERROR_PATH[flow]}`,
        fetchOptions: { signal: controller.signal },
      });

      if (controller.signal.aborted) {
        return;
      }

      if (result.error || !result.data?.url) {
        toast.error(GOOGLE_AUTH_MESSAGES[flow].error);
      }
    } catch {
      if (!controller.signal.aborted) {
        toast.error(GOOGLE_AUTH_MESSAGES[flow].error);
      }
    } finally {
      requestInFlight.current = false;
      if (abortController.current === controller) {
        abortController.current = null;
      }
      if (!controller.signal.aborted) {
        setIsGoogleSubmitting(false);
      }
    }
  }, [flow]);

  return {
    isGoogleSubmitting,
    isGoogleOAuthInFlight: () => requestInFlight.current,
    startGoogleOAuth,
  };
}

export function AuthOrDivider() {
  return (
    <div
      aria-label="or"
      className="flex items-center gap-3"
      role="separator"
    >
      <span
        aria-hidden="true"
        className="h-px flex-1 bg-slate-200 dark:bg-slate-700"
      />
      <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        or
      </span>
      <span
        aria-hidden="true"
        className="h-px flex-1 bg-slate-200 dark:bg-slate-700"
      />
    </div>
  );
}

export function GoogleAuthButton({
  disabled,
  isPending,
  onClick,
}: {
  disabled: boolean;
  isPending: boolean;
  onClick: () => void;
}) {
  return (
    <button
      aria-busy={isPending}
      className="inline-flex min-h-11 w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-900 dark:focus-visible:ring-offset-slate-950 lg:min-h-10"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {isPending ? (
        <>
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-slate-400/40 border-t-slate-700 dark:border-slate-500/40 dark:border-t-slate-200"
          />
          Redirecting to Google…
        </>
      ) : (
        <>
          <svg
            aria-hidden="true"
            className="h-5 w-5"
            viewBox="0 0 24 24"
          >
            <path
              d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.24c1.9-1.75 2.98-4.32 2.98-7.36Z"
              fill="#4285F4"
            />
            <path
              d="M12 22c2.7 0 4.97-.9 6.62-2.41l-3.24-2.51c-.9.6-2.05.96-3.38.96-2.6 0-4.8-1.76-5.59-4.12H3.07v2.59A10 10 0 0 0 12 22Z"
              fill="#34A853"
            />
            <path
              d="M6.41 13.92a6 6 0 0 1 0-3.84V7.49H3.07a10 10 0 0 0 0 9.02l3.34-2.59Z"
              fill="#FBBC05"
            />
            <path
              d="M12 6.04c1.47 0 2.79.51 3.83 1.5l2.87-2.87A9.62 9.62 0 0 0 12 2a10 10 0 0 0-8.93 5.49l3.34 2.59c.79-2.36 2.99-4.04 5.59-4.04Z"
              fill="#EA4335"
            />
          </svg>
          Continue with Google
        </>
      )}
    </button>
  );
}
