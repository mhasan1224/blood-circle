"use client";

import { useEffect, useState } from "react";

import { BLOOD_GROUPS } from "@/features/users/user-profile-types";
import { ApiClientError } from "@/lib/api-client";
import { authClient } from "@/lib/auth-client";
import {
  getAllDonationRequests,
  getOwnDonationRequests,
  getPublicDonationRequests,
} from "./donation-request-api";
import DonationRequestCard from "./donation-request-card";
import DonationRequestPageShell from "./donation-request-page-shell";
import type {
  DonationRequest,
  DonationRequestList,
  DonationRequestStatus,
  PublicDonationRequest,
} from "./donation-request-types";

type ListMode = "public" | "mine" | "all";
type RequestItem = DonationRequest | PublicDonationRequest;

const STATUS_OPTIONS: Array<{
  value: DonationRequestStatus | "all";
  label: string;
}> = [
  { value: "all", label: "All statuses" },
  { value: "pending", label: "Pending" },
  { value: "inprogress", label: "In progress" },
  { value: "done", label: "Completed" },
  { value: "canceled", label: "Canceled" },
];

const getErrorMessage = (error: unknown) =>
  error instanceof ApiClientError
    ? error.message
    : "Unable to load donation requests. Please try again.";

const getTitle = (mode: ListMode) => {
  if (mode === "public") {
    return "Pending requests";
  }

  return mode === "mine" ? "My donation requests" : "Manage requests";
};

const getDescription = (mode: ListMode) => {
  if (mode === "public") {
    return "Browse a privacy-limited summary of requests currently seeking a donor. Full details require sign in.";
  }

  return mode === "mine"
    ? "Review and filter the requests you have created."
    : "Review requests and update their status within your assigned permissions.";
};

export default function DonationRequestListPage({
  mode,
  showBrand,
}: {
  mode: ListMode;
  showBrand?: boolean;
}) {
  const { data: session, isPending: isSessionPending } =
    authClient.useSession();
  const isAuthenticated =
    mode !== "public" || (!isSessionPending && Boolean(session?.user));
  const [result, setResult] = useState<DonationRequestList<RequestItem> | null>(
    null,
  );
  const [status, setStatus] = useState<DonationRequestStatus | "all">("all");
  const [bloodGroup, setBloodGroup] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const loadRequests = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const selectedBloodGroup = BLOOD_GROUPS.find(
        (candidate) => candidate === bloodGroup,
      );
      const filters = {
        page,
        limit: 10,
        ...(status === "all" ? {} : { status }),
        ...(selectedBloodGroup ? { bloodGroup: selectedBloodGroup } : {}),
        signal: controller.signal,
      };
      const nextResult =
        mode === "public"
          ? await getPublicDonationRequests({
              page,
              limit: 10,
              signal: controller.signal,
            })
          : mode === "mine"
            ? await getOwnDonationRequests(filters)
            : await getAllDonationRequests(filters);

      if (!controller.signal.aborted) {
        setResult(nextResult);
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

    void loadRequests();
    return () => controller.abort();
  }, [bloodGroup, mode, page, reloadKey, status]);

  const handleStatusChange = (nextStatus: string) => {
    const selectedStatus = STATUS_OPTIONS.find(
      (option) => option.value === nextStatus,
    )?.value;
    setStatus(selectedStatus ?? "all");
    setPage(1);
  };

  const handleBloodGroupChange = (nextBloodGroup: string) => {
    setBloodGroup(nextBloodGroup);
    setPage(1);
  };

  const requests = result?.requests ?? [];
  const pagination = result?.pagination;

  return (
    <DonationRequestPageShell
      description={getDescription(mode)}
      showBrand={showBrand ?? mode === "public"}
      title={getTitle(mode)}
    >
      {mode !== "public" ? (
        <div className="mb-5 flex flex-wrap items-end gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Filter by status
            <select
              className="mt-1.5 min-h-10 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              onChange={(event) => handleStatusChange(event.target.value)}
              value={status}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          {mode === "all" ? (
            <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
              Filter by blood group
              <select
                className="mt-1.5 min-h-10 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                onChange={(event) =>
                  handleBloodGroupChange(event.target.value)
                }
                value={bloodGroup}
              >
                <option value="all">All blood groups</option>
                {BLOOD_GROUPS.map((group) => (
                  <option key={group} value={group}>
                    {group}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      ) : null}

      {isLoading ? (
        <div
          aria-busy="true"
          aria-label="Loading donation requests"
          className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
        />
      ) : error ? (
        <div
          className="rounded-xl border border-rose-200 bg-white p-7 dark:border-rose-950 dark:bg-slate-900"
          role="alert"
        >
          <h2 className="font-semibold">Requests unavailable</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {error}
          </p>
          <button
            className="mt-4 min-h-10 rounded-lg bg-[#142B4A] px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B]"
            onClick={() => setReloadKey((current) => current + 1)}
            type="button"
          >
            Try again
          </button>
        </div>
      ) : requests.length ? (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {requests.map((request) => (
              <DonationRequestCard
                isAuthenticated={isAuthenticated}
                key={request.id}
                request={request}
              />
            ))}
          </div>
          {pagination ? (
            <nav
              aria-label="Donation request pages"
              className="mt-6 flex items-center justify-between gap-4"
            >
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Page {pagination.page} of {Math.max(pagination.totalPages, 1)}
              </p>
              <div className="flex gap-2">
                <button
                  className="min-h-10 rounded-lg border border-slate-300 px-4 text-sm font-medium disabled:opacity-50 dark:border-slate-700"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => current - 1)}
                  type="button"
                >
                  Previous
                </button>
                <button
                  className="min-h-10 rounded-lg border border-slate-300 px-4 text-sm font-medium disabled:opacity-50 dark:border-slate-700"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((current) => current + 1)}
                  type="button"
                >
                  Next
                </button>
              </div>
            </nav>
          ) : null}
        </>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <h2 className="font-semibold">No requests found</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Try another filter or check back later.
          </p>
        </div>
      )}
    </DonationRequestPageShell>
  );
}
