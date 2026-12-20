"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { getOwnUserProfile } from "@/features/users/user-profile-api";
import type { UserProfile } from "@/features/users/user-profile-types";
import { ApiClientError } from "@/lib/api-client";
import {
  createDonationRequest,
} from "./donation-request-api";
import DonationRequestForm from "./donation-request-form";
import DonationRequestPageShell from "./donation-request-page-shell";

const getErrorMessage = (error: unknown) =>
  error instanceof ApiClientError
    ? error.message
    : "Unable to verify your account. Please try again.";

export default function CreateDonationRequestPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const loadProfile = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const currentProfile = await getOwnUserProfile(controller.signal);

        if (!controller.signal.aborted) {
          setProfile(currentProfile);
        }
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(getErrorMessage(loadError));
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    void loadProfile();
    return () => controller.abort();
  }, [retryKey]);

  return (
    <DonationRequestPageShell
      description="Provide the recipient and donation details. Your identity is taken from your signed-in account."
      showBrand={false}
      title="Create a donation request"
    >
      {isLoading ? (
        <div
          aria-busy="true"
          aria-label="Checking account permissions"
          className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
        />
      ) : error ? (
        <div className="rounded-xl border border-rose-200 bg-white p-7 dark:border-rose-950 dark:bg-slate-900" role="alert">
          <h2 className="font-semibold">Unable to verify your account</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{error}</p>
          <button
            className="mt-4 min-h-10 rounded-lg bg-[#142B4A] px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B]"
            onClick={() => setRetryKey((current) => current + 1)}
            type="button"
          >
            Try again
          </button>
        </div>
      ) : profile?.role !== "donor" ? (
        <div className="rounded-xl border border-amber-200 bg-white p-7 dark:border-amber-900 dark:bg-slate-900" role="alert">
          <h2 className="font-semibold">Request creation is not available</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Only donor accounts can create donation requests.
          </p>
          <Link
            className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-[#142B4A] px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B]"
            href="/dashboard"
          >
            Return to dashboard
          </Link>
        </div>
      ) : profile?.role === "donor" ? (
        <DonationRequestForm
          onSave={async (fields) => {
            const request = await createDonationRequest(fields);
            return request.id;
          }}
          onSuccess={(id) => {
            if (id) {
              router.replace(
                `/dashboard/donation-requests/${encodeURIComponent(id)}`,
              );
            }
          }}
          requester={{ name: profile.name, email: profile.email }}
          submitLabel="Create request"
          successMessage="Donation request created."
        />
      ) : null}
    </DonationRequestPageShell>
  );
}
