"use client";

import Link from "next/link";
import { MotionConfig, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { getPublicDonationRequests } from "@/features/donation-requests/donation-request-api";
import DonationRequestCard from "@/features/donation-requests/donation-request-card";
import type { PublicDonationRequest } from "@/features/donation-requests/donation-request-types";
import { ApiClientError } from "@/lib/api-client";
import { authClient } from "@/lib/auth-client";

const getErrorMessage = (error: unknown) =>
  error instanceof ApiClientError
    ? error.message
    : "Unable to load recent pending requests right now.";

export default function FeaturedDonationRequests() {
  const { data: session, isPending: isSessionPending } =
    authClient.useSession();
  const isAuthenticated = !isSessionPending && Boolean(session?.user);
  const [requests, setRequests] = useState<PublicDonationRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const loadFeatured = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const result = await getPublicDonationRequests({
          page: 1,
          limit: 3,
          signal: controller.signal,
        });

        if (!controller.signal.aborted) {
          setRequests(result.requests.slice(0, 3));
        }
      } catch (loadError) {
        if (!controller.signal.aborted) {
          const message = getErrorMessage(loadError);
          setError(message);
          toast.error(message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    void loadFeatured();
    return () => controller.abort();
  }, [reloadKey]);

  return (
    <section
      aria-labelledby="featured-requests-heading"
      className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20"
      id="featured-requests"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B93645] dark:text-rose-300">
            Active needs
          </p>
          <h2
            className="mt-3 text-3xl font-semibold tracking-tight text-[#142B4A] dark:text-white sm:text-4xl"
            id="featured-requests-heading"
          >
            Featured pending requests
          </h2>
          <p className="mt-3 text-base leading-7 text-slate-600 dark:text-slate-300">
            Recent public pending donation requests. Sign in to view full
            hospital coordination details and confirm if you can donate.
          </p>
        </div>
        <Link
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-[#142B4A] transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
          href="/donation-requests"
        >
          Browse all pending requests
        </Link>
      </div>

      <div className="mt-10">
        {isLoading ? (
          <div
            aria-busy="true"
            aria-label="Loading featured donation requests"
            className="grid gap-5 md:grid-cols-3"
          >
            {[0, 1, 2].map((item) => (
              <div
                aria-hidden="true"
                className="h-52 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                key={item}
              />
            ))}
          </div>
        ) : error ? (
          <div
            className="rounded-2xl border border-rose-200 bg-white p-7 text-center dark:border-rose-950 dark:bg-slate-900"
            role="alert"
          >
            <h3 className="text-lg font-semibold text-[#142B4A] dark:text-white">
              Featured requests unavailable
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {error}
            </p>
            <button
              className="mt-5 inline-flex min-h-10 items-center justify-center rounded-lg bg-[#142B4A] px-4 text-sm font-semibold text-white transition hover:bg-[#1d3d65] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B]"
              onClick={() => setReloadKey((current) => current + 1)}
              type="button"
            >
              Try again
            </button>
          </div>
        ) : requests.length > 0 ? (
          <MotionConfig reducedMotion="user">
            <motion.div
              animate={{ opacity: 1, y: 0 }}
              className="grid gap-5 md:grid-cols-2 lg:grid-cols-3"
              initial={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
            >
              {requests.map((request) => (
                <DonationRequestCard
                  isAuthenticated={isAuthenticated}
                  key={request.id}
                  request={request}
                />
              ))}
            </motion.div>
          </MotionConfig>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-lg font-semibold text-[#142B4A] dark:text-white">
              No pending requests right now
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              You can still search for registered donors or join as a donor to
              stay ready.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
