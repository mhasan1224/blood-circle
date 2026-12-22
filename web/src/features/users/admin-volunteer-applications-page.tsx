"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import ThemedToaster from "@/components/themed-toaster";
import { ApiClientError } from "@/lib/api-client";
import {
  getAdminVolunteerApplications,
  getOwnUserProfile,
  reviewManagedVolunteerApplication,
  type AdminVolunteerApplicationList,
  type AdminVolunteerApplicationStatusFilter,
} from "./user-profile-api";
import {
  getVolunteerApplication,
  type UserProfile,
  type VolunteerApplicationDecision,
  type VolunteerApplicationStatus,
} from "./user-profile-types";

const PAGE_SIZE = 10;

const statusOptions: Array<{
  value: AdminVolunteerApplicationStatusFilter;
  label: string;
}> = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "all", label: "All statuses" },
];

const applicationStatusBadgeClass: Record<
  VolunteerApplicationStatus,
  string
> = {
  not_applied:
    "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  pending:
    "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  approved:
    "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  rejected: "bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-200",
};

const applicationStatusLabel: Record<VolunteerApplicationStatus, string> = {
  not_applied: "Not applied",
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
};

const getErrorMessage = (error: unknown) =>
  error instanceof ApiClientError
    ? error.message
    : "Unable to load volunteer applications. Please try again.";

const formatDate = (value: string | null) => {
  if (!value) {
    return "—";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    year: "numeric",
  }).format(date);
};

function LoadingApplications() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading volunteer applications"
      className="space-y-3"
    >
      {[0, 1, 2, 3].map((row) => (
        <div
          aria-hidden="true"
          className="h-20 animate-pulse rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
          key={row}
        />
      ))}
    </div>
  );
}

export default function AdminVolunteerApplicationsPage() {
  const [access, setAccess] = useState<
    "checking" | "allowed" | "denied" | "error"
  >("checking");
  const [adminProfileId, setAdminProfileId] = useState<string | null>(null);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [accessRetryKey, setAccessRetryKey] = useState(0);
  const [result, setResult] =
    useState<AdminVolunteerApplicationList | null>(null);
  const [status, setStatus] =
    useState<AdminVolunteerApplicationStatusFilter>("pending");
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [activeAction, setActiveAction] = useState<{
    profileId: string;
    decision: VolunteerApplicationDecision;
  } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const verifyAdminAccess = async () => {
      setAccess("checking");
      setAccessError(null);

      try {
        const profile = await getOwnUserProfile(controller.signal);

        if (!controller.signal.aborted) {
          if (profile.role === "admin") {
            setAdminProfileId(profile.id);
            setAccess("allowed");
          } else {
            setAccess("denied");
          }
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setAccessError(getErrorMessage(error));
          setAccess("error");
        }
      }
    };

    void verifyAdminAccess();
    return () => controller.abort();
  }, [accessRetryKey]);

  useEffect(() => {
    if (access !== "allowed") {
      return;
    }

    const controller = new AbortController();

    const loadApplications = async () => {
      setIsLoading(true);
      setLoadError(null);

      try {
        const nextResult = await getAdminVolunteerApplications({
          status,
          page,
          limit: PAGE_SIZE,
          signal: controller.signal,
        });

        if (controller.signal.aborted) {
          return;
        }

        setResult(nextResult);

        if (
          nextResult.applications.length === 0 &&
          page > 1 &&
          page > nextResult.pagination.totalPages
        ) {
          setPage(Math.max(1, nextResult.pagination.totalPages));
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadError(getErrorMessage(error));
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    void loadApplications();
    return () => controller.abort();
  }, [access, page, reloadKey, status]);

  const handleStatusFilter = (value: string) => {
    const selected = statusOptions.find((option) => option.value === value);
    setStatus(selected?.value ?? "pending");
    setPage(1);
  };

  const handleReview = async (
    applicant: UserProfile,
    decision: VolunteerApplicationDecision,
  ) => {
    if (activeAction) {
      return;
    }

    const isApproval = decision === "approve";
    const confirmationMessage = isApproval
      ? `Approve ${applicant.name}'s volunteer application? Their account will be promoted to volunteer and they will gain volunteer access.`
      : `Reject ${applicant.name}'s volunteer application? Their account will remain a donor and they can reapply later.`;

    if (!window.confirm(confirmationMessage)) {
      return;
    }

    setActiveAction({ profileId: applicant.id, decision });

    try {
      await reviewManagedVolunteerApplication(applicant.id, decision);
      toast.success(
        isApproval
          ? `${applicant.name}'s volunteer application has been approved.`
          : `${applicant.name}'s volunteer application has been rejected.`,
      );
      setReloadKey((current) => current + 1);
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Unable to review the volunteer application. Please try again.",
      );
    } finally {
      setActiveAction(null);
    }
  };

  const applications = result?.applications ?? [];
  const pagination = result?.pagination;

  return (
    <>
      <ThemedToaster />
      <main className="min-h-screen bg-[#F4F7FA] px-4 py-8 text-slate-950 dark:bg-slate-950 dark:text-slate-50 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-7xl">
          <header className="mb-8 border-b border-slate-200 pb-6 dark:border-slate-800">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B93645] dark:text-rose-300">
              Administration
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#142B4A] dark:text-white sm:text-4xl">
              Volunteer applications
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
              Review donor applications for volunteer access. Approving an
              application promotes the donor to volunteer; rejecting keeps their
              donor role and lets them reapply later.
            </p>
          </header>

          {access === "checking" ? (
            <LoadingApplications />
          ) : access === "denied" ? (
            <section
              className="rounded-xl border border-rose-200 bg-white p-8 text-center dark:border-rose-950 dark:bg-slate-900"
              role="alert"
            >
              <h2 className="text-lg font-semibold">Admin access required</h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Your account does not have permission to review volunteer
                applications.
              </p>
            </section>
          ) : access === "error" ? (
            <section
              className="rounded-xl border border-rose-200 bg-white p-8 text-center dark:border-rose-950 dark:bg-slate-900"
              role="alert"
            >
              <h2 className="text-lg font-semibold">
                We couldn&apos;t verify your access
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                {accessError}
              </p>
              <button
                className="mt-5 min-h-10 rounded-md bg-[#142B4A] px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                onClick={() => setAccessRetryKey((current) => current + 1)}
                type="button"
              >
                Try again
              </button>
            </section>
          ) : (
            <>
              <section
                aria-label="Volunteer application filters"
                className="mb-5 flex flex-wrap items-end gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  Filter by application status
                  <select
                    className="mt-1.5 min-h-10 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                    onChange={(event) => handleStatusFilter(event.target.value)}
                    value={status}
                  >
                    {statusOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              </section>

              {isLoading ? (
                <LoadingApplications />
              ) : loadError ? (
                <section
                  className="rounded-xl border border-rose-200 bg-white p-8 text-center dark:border-rose-950 dark:bg-slate-900"
                  role="alert"
                >
                  <h2 className="text-lg font-semibold">
                    We couldn&apos;t load volunteer applications
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                    {loadError}
                  </p>
                  <button
                    className="mt-5 min-h-10 rounded-md bg-[#142B4A] px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                    onClick={() => setReloadKey((current) => current + 1)}
                    type="button"
                  >
                    Try again
                  </button>
                </section>
              ) : applications.length === 0 ? (
                <section className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
                  <h2 className="text-lg font-semibold">
                    No volunteer applications found
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                    Try changing the selected status filter.
                  </p>
                </section>
              ) : (
                <>
                  <div
                    aria-label="Volunteer applications"
                    className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
                    role="region"
                    tabIndex={0}
                  >
                    <table className="w-full min-w-[1080px] text-left text-sm">
                      <caption className="sr-only">
                        Donor volunteer applications and review actions
                      </caption>
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                        <tr>
                          <th className="px-4 py-3 font-semibold" scope="col">
                            Applicant
                          </th>
                          <th className="px-4 py-3 font-semibold" scope="col">
                            Blood group
                          </th>
                          <th className="px-4 py-3 font-semibold" scope="col">
                            District / upazila
                          </th>
                          <th className="px-4 py-3 font-semibold" scope="col">
                            Current account
                          </th>
                          <th className="px-4 py-3 font-semibold" scope="col">
                            Application
                          </th>
                          <th className="px-4 py-3 font-semibold" scope="col">
                            Submitted
                          </th>
                          <th className="px-4 py-3 font-semibold" scope="col">
                            Reviewed
                          </th>
                          <th className="px-4 py-3 font-semibold" scope="col">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {applications.map((applicant) => {
                          const application =
                            getVolunteerApplication(applicant);
                          const isSelf = applicant.id === adminProfileId;
                          const canReview =
                            application.status === "pending" &&
                            applicant.role === "donor" &&
                            !isSelf;
                          const isApproving =
                            activeAction?.profileId === applicant.id &&
                            activeAction.decision === "approve";
                          const isRejecting =
                            activeAction?.profileId === applicant.id &&
                            activeAction.decision === "reject";

                          return (
                            <tr key={applicant.id}>
                              <td className="px-4 py-4">
                                <p className="font-medium text-slate-900 dark:text-white">
                                  {applicant.name}
                                  {isSelf ? (
                                    <span className="ml-2 text-xs text-slate-500">
                                      (you)
                                    </span>
                                  ) : null}
                                </p>
                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                  {applicant.email}
                                </p>
                              </td>
                              <td className="px-4 py-4">
                                {applicant.bloodGroup ?? "—"}
                              </td>
                              <td className="px-4 py-4">
                                {[applicant.district, applicant.upazila]
                                  .filter(Boolean)
                                  .join(", ") || "—"}
                              </td>
                              <td className="px-4 py-4">
                                <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium capitalize text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                                  {applicant.role}
                                </span>
                                <p
                                  className={`mt-1 text-xs capitalize ${
                                    applicant.status === "active"
                                      ? "text-emerald-700 dark:text-emerald-300"
                                      : "text-rose-700 dark:text-rose-300"
                                  }`}
                                >
                                  {applicant.status}
                                </p>
                              </td>
                              <td className="px-4 py-4">
                                <span
                                  className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${applicationStatusBadgeClass[application.status]}`}
                                >
                                  {applicationStatusLabel[application.status]}
                                </span>
                              </td>
                              <td className="px-4 py-4 text-slate-600 dark:text-slate-300">
                                {formatDate(application.submittedAt)}
                              </td>
                              <td className="px-4 py-4 text-slate-600 dark:text-slate-300">
                                {formatDate(application.reviewedAt)}
                              </td>
                              <td className="px-4 py-4">
                                {canReview ? (
                                  <div className="flex flex-wrap gap-2">
                                    <button
                                      aria-label={`Approve ${applicant.name}`}
                                      className="inline-flex min-h-9 items-center justify-center rounded-md border border-emerald-200 px-3 text-xs font-medium text-emerald-800 transition hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-900 dark:text-emerald-300 dark:hover:bg-emerald-950"
                                      disabled={activeAction !== null}
                                      onClick={() =>
                                        void handleReview(applicant, "approve")
                                      }
                                      type="button"
                                    >
                                      {isApproving
                                        ? "Approving…"
                                        : "Approve"}
                                    </button>
                                    <button
                                      aria-label={`Reject ${applicant.name}`}
                                      className="inline-flex min-h-9 items-center justify-center rounded-md border border-rose-200 px-3 text-xs font-medium text-rose-700 transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950"
                                      disabled={activeAction !== null}
                                      onClick={() =>
                                        void handleReview(applicant, "reject")
                                      }
                                      type="button"
                                    >
                                      {isRejecting
                                        ? "Rejecting…"
                                        : "Reject"}
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-xs text-slate-500 dark:text-slate-400">
                                    —
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-4 flex flex-col gap-3 text-sm text-slate-600 dark:text-slate-300 sm:flex-row sm:items-center sm:justify-between">
                    <p>
                      Showing {applications.length} of{" "}
                      {pagination?.totalItems ?? 0} applications
                      {pagination && pagination.totalPages > 0
                        ? ` · Page ${pagination.page} of ${pagination.totalPages}`
                        : ""}
                    </p>
                    {pagination && pagination.totalPages > 1 ? (
                      <div className="flex gap-2">
                        <button
                          className="min-h-10 rounded-md border border-slate-300 px-3 font-medium hover:bg-white disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-900"
                          disabled={pagination.page <= 1}
                          onClick={() => setPage((current) => current - 1)}
                          type="button"
                        >
                          Previous
                        </button>
                        <button
                          className="min-h-10 rounded-md border border-slate-300 px-3 font-medium hover:bg-white disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-900"
                          disabled={pagination.page >= pagination.totalPages}
                          onClick={() => setPage((current) => current + 1)}
                          type="button"
                        >
                          Next
                        </button>
                      </div>
                    ) : null}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}
