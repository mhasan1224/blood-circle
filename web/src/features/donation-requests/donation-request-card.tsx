import Link from "next/link";

import type {
  DonationRequest,
  PublicDonationRequest,
} from "./donation-request-types";

const STATUS_LABELS: Record<DonationRequest["status"], string> = {
  pending: "Pending",
  inprogress: "In progress",
  done: "Completed",
  canceled: "Canceled",
};

const STATUS_CLASS: Record<DonationRequest["status"], string> = {
  pending:
    "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950 dark:text-amber-200 dark:ring-amber-900",
  inprogress:
    "bg-sky-50 text-sky-800 ring-sky-200 dark:bg-sky-950 dark:text-sky-200 dark:ring-sky-900",
  done:
    "bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-950 dark:text-emerald-200 dark:ring-emerald-900",
  canceled:
    "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700",
};

const formatDate = (date: string) =>
  new Date(`${date}T00:00:00.000Z`).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

export default function DonationRequestCard({
  isAuthenticated = false,
  request,
}: {
  isAuthenticated?: boolean;
  request: DonationRequest | PublicDonationRequest;
}) {
  const recipientName =
    "recipientName" in request ? request.recipientName : undefined;
  const heading =
    recipientName ??
    (isAuthenticated
      ? "Pending blood request"
      : "Recipient details shared after sign in");
  const actionLabel = recipientName
    ? "View request"
    : isAuthenticated
      ? "View details"
      : "Sign in to view details";

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {request.bloodGroup} blood
          </p>
          <h2 className="mt-1 text-lg font-semibold text-[#142B4A] dark:text-white">
            {heading}
          </h2>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${STATUS_CLASS[request.status]}`}
        >
          {STATUS_LABELS[request.status]}
        </span>
      </div>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-slate-500 dark:text-slate-400">Location</dt>
          <dd className="mt-1 font-medium text-slate-800 dark:text-slate-200">
            {request.recipientUpazila}, {request.recipientDistrict}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500 dark:text-slate-400">
            Requested donation
          </dt>
          <dd className="mt-1 font-medium text-slate-800 dark:text-slate-200">
            {formatDate(request.donationDate)} at {request.donationTime}
          </dd>
        </div>
      </dl>
      <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
        <Link
          className="inline-flex min-h-10 items-center rounded-md text-sm font-semibold text-[#B93645] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-rose-300"
          href={`/dashboard/donation-requests/${encodeURIComponent(request.id)}`}
        >
          {actionLabel}
        </Link>
      </div>
    </article>
  );
}
