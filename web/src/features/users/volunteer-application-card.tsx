"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";

import { ApiClientError } from "@/lib/api-client";
import { submitOwnVolunteerApplication } from "./user-profile-api";
import {
  getVolunteerApplication,
  type UserProfile,
  type VolunteerApplicationStatus,
} from "./user-profile-types";

const STATUS_BADGE_CLASS: Record<VolunteerApplicationStatus, string> = {
  not_applied:
    "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  pending:
    "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  approved:
    "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  rejected: "bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-200",
};

const STATUS_LABEL: Record<VolunteerApplicationStatus, string> = {
  not_applied: "Not applied",
  pending: "Pending review",
  approved: "Approved",
  rejected: "Rejected",
};

const formatApplicationDate = (value: string | null) => {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    year: "numeric",
  }).format(date);
};

const getApplicationDescription = (
  profile: UserProfile,
  status: VolunteerApplicationStatus,
) => {
  if (profile.role === "volunteer") {
    return "You have volunteer access and can help manage donation requests.";
  }

  switch (status) {
    case "pending":
      return "Your application is awaiting administrator review. You can't submit another application while it is pending.";
    case "approved":
      return "Your volunteer application was approved.";
    case "rejected":
      return "Your previous application was not approved. You can reapply when you're ready.";
    default:
      return "Apply for volunteer access to help review and manage donation requests. An administrator will review your application.";
  }
};

export default function VolunteerApplicationCard({
  onProfileUpdated,
  profile,
}: {
  onProfileUpdated: (profile: UserProfile) => void;
  profile: UserProfile;
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const requestInFlight = useRef(false);

  if (profile.role === "admin") {
    return null;
  }

  const application = getVolunteerApplication(profile);
  const submittedAt = formatApplicationDate(application.submittedAt);
  const reviewedAt = formatApplicationDate(application.reviewedAt);
  const canApply =
    profile.role === "donor" &&
    (application.status === "not_applied" ||
      application.status === "rejected");
  const actionLabel =
    application.status === "rejected"
      ? "Reapply to volunteer"
      : "Apply to volunteer";

  const handleApply = async () => {
    if (requestInFlight.current || isSubmitting) {
      return;
    }

    const confirmed = window.confirm(
      application.status === "rejected"
        ? "Reapply for volunteer access? An administrator will review your new application."
        : "Apply for volunteer access? An administrator will review your application.",
    );

    if (!confirmed) {
      return;
    }

    requestInFlight.current = true;
    setIsSubmitting(true);

    try {
      const updatedProfile = await submitOwnVolunteerApplication();
      onProfileUpdated(updatedProfile);
      toast.success("Your volunteer application has been submitted.");
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Unable to submit your volunteer application. Please try again.",
      );
    } finally {
      requestInFlight.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <section
      aria-busy={isSubmitting}
      aria-labelledby="volunteer-application-heading"
      className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rose-700 dark:text-rose-300">
            Volunteer access
          </p>
          <h2
            className="mt-2 text-lg font-semibold text-zinc-950 dark:text-white"
            id="volunteer-application-heading"
          >
            Volunteer application
          </h2>
        </div>
        <span
          className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${STATUS_BADGE_CLASS[application.status]}`}
        >
          {STATUS_LABEL[application.status]}
        </span>
      </div>

      <p className="mt-3 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        {getApplicationDescription(profile, application.status)}
      </p>

      {submittedAt || reviewedAt ? (
        <dl className="mt-4 space-y-1.5 text-xs text-zinc-500 dark:text-zinc-400">
          {submittedAt ? (
            <div className="flex flex-wrap gap-x-2">
              <dt>Submitted</dt>
              <dd>
                <time dateTime={application.submittedAt ?? undefined}>
                  {submittedAt}
                </time>
              </dd>
            </div>
          ) : null}
          {reviewedAt ? (
            <div className="flex flex-wrap gap-x-2">
              <dt>Reviewed</dt>
              <dd>
                <time dateTime={application.reviewedAt ?? undefined}>
                  {reviewedAt}
                </time>
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      {canApply ? (
        <button
          className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-[#142B4A] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1d3d65] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70 dark:focus-visible:ring-offset-zinc-900"
          disabled={isSubmitting}
          onClick={() => void handleApply()}
          type="button"
        >
          {isSubmitting ? (
            <>
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
              />
              Submitting application…
            </>
          ) : (
            actionLabel
          )}
        </button>
      ) : null}
    </section>
  );
}
