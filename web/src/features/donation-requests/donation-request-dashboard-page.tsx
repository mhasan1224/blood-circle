"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { getOwnUserProfile } from "@/features/users/user-profile-api";
import type { UserProfile } from "@/features/users/user-profile-types";
import {
  getDashboardStatistics,
  type DashboardStatistics,
} from "@/features/dashboard/dashboard-api";
import DashboardStatisticsCards from "@/features/dashboard/dashboard-statistics";
import { ApiClientError } from "@/lib/api-client";
import {
  getAllDonationRequests,
  getOwnDonationRequests,
} from "./donation-request-api";
import DonationRequestCard from "./donation-request-card";
import DonationRequestPageShell from "./donation-request-page-shell";
import type { DonationRequest } from "./donation-request-types";

const getErrorMessage = (error: unknown) =>
  error instanceof ApiClientError
    ? error.message
    : "Unable to load your dashboard. Please try again.";

export default function DonationRequestDashboardPage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [requests, setRequests] = useState<DonationRequest[]>([]);
  const [statistics, setStatistics] = useState<DashboardStatistics | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const loadDashboard = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const currentProfile = await getOwnUserProfile(controller.signal);
        const requestsPromise =
          currentProfile.role === "donor"
            ? getOwnDonationRequests({ limit: 3, signal: controller.signal })
            : getAllDonationRequests({ limit: 3, signal: controller.signal });
        const statisticsPromise =
          currentProfile.role === "donor"
            ? Promise.resolve(null)
            : getDashboardStatistics(controller.signal);
        const [result, currentStatistics] = await Promise.all([
          requestsPromise,
          statisticsPromise,
        ]);

        if (!controller.signal.aborted) {
          setProfile(currentProfile);
          setRequests(result.requests);
          setStatistics(currentStatistics);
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

    void loadDashboard();
    return () => controller.abort();
  }, [retryKey]);

  const isDonor = profile?.role === "donor";
  const isVolunteer = profile?.role === "volunteer";

  return (
    <DonationRequestPageShell
      description="Your recent donation requests and the actions available to your account."
      showBrand={false}
      title="Your dashboard"
    >
      {isLoading ? (
        <div
          aria-busy="true"
          aria-label="Loading dashboard"
          className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
        />
      ) : error ? (
        <div
          className="rounded-xl border border-rose-200 bg-white p-7 dark:border-rose-950 dark:bg-slate-900"
          role="alert"
        >
          <h2 className="text-lg font-semibold">Dashboard unavailable</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {error}
          </p>
          <button
            className="mt-5 min-h-10 rounded-lg bg-[#142B4A] px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B]"
            onClick={() => setRetryKey((current) => current + 1)}
            type="button"
          >
            Try again
          </button>
        </div>
      ) : profile ? (
        <>
          <section className="rounded-2xl bg-[#142B4A] p-6 text-white shadow-sm sm:p-8">
            <p className="text-sm font-medium text-white/75">Welcome back</p>
            <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">
              {profile.name}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/80">
              {isDonor
                ? "Review your latest requests or create a new request when someone needs support."
                : "Review recent requests and manage donation status according to your role."}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              {isDonor ? (
                <Link
                  className="inline-flex min-h-10 items-center justify-center rounded-lg bg-white px-4 text-sm font-semibold text-[#142B4A] transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B]"
                  href="/dashboard/create-donation-request"
                >
                  Create a request
                </Link>
              ) : null}
              <Link
                className="inline-flex min-h-10 items-center justify-center rounded-lg border border-white/50 px-4 text-sm font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                href={isDonor ? "/dashboard/my-donation-requests" : "/dashboard/requests"}
              >
                {isDonor ? "My requests" : "Manage requests"}
              </Link>
            </div>
          </section>

          {!isDonor && statistics ? (
            <DashboardStatisticsCards statistics={statistics} />
          ) : null}

          <section className="mt-8">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-[#142B4A] dark:text-white">
                  {isDonor ? "Your recent requests" : "Recent requests"}
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Showing up to three recent requests.
                </p>
              </div>
              <Link
                className="text-sm font-semibold text-[#B93645] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-rose-300"
                href={isDonor ? "/dashboard/my-donation-requests" : "/dashboard/requests"}
              >
                View all
              </Link>
            </div>
            {requests.length ? (
              <div className="grid gap-4 lg:grid-cols-2">
                {requests.slice(0, 3).map((request) => (
                  <DonationRequestCard key={request.id} request={request} />
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center dark:border-slate-700 dark:bg-slate-900">
                <h3 className="font-semibold">No donation requests yet</h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                  {isVolunteer
                    ? "There are no requests to review right now."
                    : "A request will appear here after it has been created."}
                </p>
              </div>
            )}
          </section>
        </>
      ) : null}
    </DonationRequestPageShell>
  );
}
