"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { getOwnUserProfile } from "@/features/users/user-profile-api";
import type { UserProfile } from "@/features/users/user-profile-types";
import { ApiClientError } from "@/lib/api-client";
import {
  confirmDonationRequest,
  deleteDonationRequest,
  getDonationRequest,
  updateDonationRequestStatus,
} from "./donation-request-api";
import DonationRequestPageShell from "./donation-request-page-shell";
import type {
  DonationRequestDetails,
  DonationRequestStatus,
} from "./donation-request-types";

type DialogType = "confirm" | "delete" | null;

const STATUS_LABELS: Record<DonationRequestStatus, string> = {
  pending: "Pending",
  inprogress: "In progress",
  done: "Completed",
  canceled: "Canceled",
};

const getErrorMessage = (error: unknown) =>
  error instanceof ApiClientError
    ? error.message
    : "Unable to load this donation request. Please try again.";

const formatDate = (date: string) =>
  new Date(`${date}T00:00:00.000Z`).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

export default function DonationRequestDetailPage({
  requestId,
}: {
  requestId: string;
}) {
  const router = useRouter();
  const [request, setRequest] = useState<DonationRequestDetails | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isActing, setIsActing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogType>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const loadData = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const [currentRequest, currentProfile] = await Promise.all([
          getDonationRequest(requestId, controller.signal),
          getOwnUserProfile(controller.signal),
        ]);

        if (!controller.signal.aborted) {
          setRequest(currentRequest);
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

    void loadData();
    return () => controller.abort();
  }, [requestId, retryKey]);

  const isOwner = Boolean(
    request &&
      profile &&
      request.requesterEmail &&
      request.requesterEmail === profile.email,
  );
  const isAssignedDonor = Boolean(
    request?.assignedDonor && profile?.email === request.assignedDonor.email,
  );
  const canEdit =
    Boolean(
      profile?.role === "donor" &&
        isOwner &&
        request?.status === "pending",
    );
  const canDelete =
    Boolean(profile?.role === "admin") ||
    Boolean(
      profile?.role === "donor" &&
        isOwner &&
        request?.status === "pending",
    );

  const updateStatus = async (status: DonationRequestStatus) => {
    if (!request || isActing) {
      return;
    }

    setIsActing(true);

    try {
      const updated = await updateDonationRequestStatus(request.id, status);
      setRequest(updated);
      toast.success(`Request status changed to ${STATUS_LABELS[status].toLowerCase()}.`);
    } catch (actionError) {
      toast.error(
        actionError instanceof ApiClientError
          ? actionError.message
          : "Unable to update the request status. Please try again.",
      );
    } finally {
      setIsActing(false);
    }
  };

  const confirmDonation = async () => {
    if (!request || isActing) {
      return;
    }

    setIsActing(true);

    try {
      const updated = await confirmDonationRequest(request.id);
      setRequest(updated);
      setDialog(null);
      toast.success("Your donation confirmation was recorded.");
    } catch (actionError) {
      toast.error(
        actionError instanceof ApiClientError
          ? actionError.message
          : "Unable to confirm this request. Please try again.",
      );
    } finally {
      setIsActing(false);
    }
  };

  const removeRequest = async () => {
    if (!request || isActing) {
      return;
    }

    setIsActing(true);

    try {
      await deleteDonationRequest(request.id);
      toast.success("Donation request deleted.");
      router.replace(
        profile?.role === "donor"
          ? "/dashboard/my-donation-requests"
          : "/dashboard/requests",
      );
    } catch (actionError) {
      toast.error(
        actionError instanceof ApiClientError
          ? actionError.message
          : "Unable to delete this request. Please try again.",
      );
      setIsActing(false);
    }
  };

  const canConfirm =
    profile?.role === "donor" &&
    !isOwner &&
    request?.status === "pending";
  const canUpdateStatus = Boolean(
    (request?.status === "inprogress" &&
      (profile?.role === "volunteer" ||
        profile?.role === "admin" ||
        (profile?.role === "donor" && (isOwner || isAssignedDonor)))) ||
      (request?.status === "pending" && profile?.role === "admin"),
  );

  return (
    <DonationRequestPageShell
      description="Full request information is available only to signed-in users with permission to view this request."
      showBrand={false}
      title="Donation request details"
    >
      {isLoading ? (
        <div
          aria-busy="true"
          aria-label="Loading donation request"
          className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
        />
      ) : error ? (
        <div className="rounded-xl border border-rose-200 bg-white p-7 dark:border-rose-950 dark:bg-slate-900" role="alert">
          <h2 className="font-semibold">Request unavailable</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{error}</p>
          <button
            className="mt-4 min-h-10 rounded-lg bg-[#142B4A] px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B]"
            onClick={() => setRetryKey((current) => current + 1)}
            type="button"
          >
            Try again
          </button>
        </div>
      ) : request && profile ? (
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-[#B93645] dark:text-rose-300">
                {request.bloodGroup} blood
              </p>
              <h2 className="mt-2 text-2xl font-semibold text-[#142B4A] dark:text-white">
                {request.recipientName}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {request.recipientUpazila}, {request.recipientDistrict}
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold dark:bg-slate-800">
              {STATUS_LABELS[request.status]}
            </span>
          </div>

          <dl className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {request.requesterName && request.requesterEmail ? (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Requester
                </dt>
                <dd className="mt-1 font-medium">{request.requesterName}</dd>
                <dd className="text-sm text-slate-600 dark:text-slate-300">
                  {request.requesterEmail}
                </dd>
              </div>
            ) : (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Requester
                </dt>
                <dd className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Contact details are shared after you confirm donation.
                </dd>
              </div>
            )}
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Donation date and time
              </dt>
              <dd className="mt-1 font-medium">
                {formatDate(request.donationDate)} at {request.donationTime}
              </dd>
            </div>
            {request.assignedDonor ? (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Assigned donor
                </dt>
                <dd className="mt-1 font-medium">
                  {request.assignedDonor.name}
                </dd>
                <dd className="text-sm text-slate-600 dark:text-slate-300">
                  {request.assignedDonor.email}
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Hospital
              </dt>
              <dd className="mt-1 font-medium">{request.hospitalName}</dd>
              <dd className="text-sm text-slate-600 dark:text-slate-300">
                {request.fullAddress}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Request message
              </dt>
              <dd className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700 dark:text-slate-200">
                {request.requestMessage}
              </dd>
            </div>
          </dl>

          <div className="mt-7 flex flex-wrap gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
            {canConfirm ? (
              <button
                className="min-h-11 rounded-lg bg-[#B93645] px-5 text-sm font-semibold text-white transition hover:bg-[#982d39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A] disabled:opacity-60"
                disabled={isActing}
                onClick={() => setDialog("confirm")}
                type="button"
              >
                I can donate
              </button>
            ) : null}
            {canUpdateStatus && request.status === "pending" ? (
              <button
                className="min-h-11 rounded-lg bg-[#142B4A] px-5 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] disabled:opacity-60"
                disabled={isActing}
                onClick={() => void updateStatus("inprogress")}
                type="button"
              >
                Mark in progress
              </button>
            ) : null}
            {canUpdateStatus &&
            request.status === "inprogress" &&
            (profile.role !== "donor" || isAssignedDonor) ? (
              <button
                className="min-h-11 rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] disabled:opacity-60"
                disabled={isActing}
                onClick={() => void updateStatus("done")}
                type="button"
              >
                Mark completed
              </button>
            ) : null}
            {canUpdateStatus && request.status === "inprogress" ? (
              <>
                <button
                  className="min-h-11 rounded-lg border border-slate-300 px-5 text-sm font-semibold text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] disabled:opacity-60 dark:border-slate-700 dark:text-slate-200"
                  disabled={isActing}
                  onClick={() => void updateStatus("canceled")}
                  type="button"
                >
                  Cancel request
                </button>
              </>
            ) : null}
            {canEdit ? (
              <Link
                className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:border-slate-700"
                href={`/dashboard/donation-requests/${encodeURIComponent(request.id)}/edit`}
              >
                Edit request
              </Link>
            ) : null}
            {canDelete ? (
              <button
                className="min-h-11 rounded-lg border border-rose-300 px-5 text-sm font-semibold text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:border-rose-900 dark:text-rose-300"
                disabled={isActing}
                onClick={() => setDialog("delete")}
                type="button"
              >
                Delete request
              </button>
            ) : null}
          </div>
        </article>
      ) : null}

      {dialog ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <section
            aria-describedby="request-dialog-description"
            aria-labelledby="request-dialog-title"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900"
            role="alertdialog"
          >
            <h2
              className="text-lg font-semibold text-[#142B4A] dark:text-white"
              id="request-dialog-title"
            >
              {dialog === "confirm" ? "Confirm your donation" : "Delete this request?"}
            </h2>
            <p
              className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300"
              id="request-dialog-description"
            >
              {dialog === "confirm"
                ? "Your profile details below are read-only. Confirming moves this pending request to in progress."
                : "This action permanently removes the request. You cannot undo it."}
            </p>
            {dialog === "confirm" ? (
              <dl className="mt-4 rounded-lg bg-slate-50 p-4 text-sm dark:bg-slate-950">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500 dark:text-slate-400">Donor</dt>
                  <dd className="font-medium">{profile?.name}</dd>
                </div>
                <div className="mt-2 flex justify-between gap-3">
                  <dt className="text-slate-500 dark:text-slate-400">Email</dt>
                  <dd className="break-all text-right font-medium">{profile?.email}</dd>
                </div>
              </dl>
            ) : null}
            <div className="mt-6 flex flex-col-reverse justify-end gap-3 sm:flex-row">
              <button
                autoFocus
                className="min-h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold dark:border-slate-700"
                disabled={isActing}
                onClick={() => setDialog(null)}
                type="button"
              >
                Go back
              </button>
              <button
                className={`min-h-10 rounded-lg px-4 text-sm font-semibold text-white disabled:opacity-60 ${dialog === "delete" ? "bg-rose-700" : "bg-[#142B4A]"}`}
                disabled={isActing}
                onClick={() =>
                  dialog === "confirm"
                    ? void confirmDonation()
                    : void removeRequest()
                }
                type="button"
              >
                {isActing
                  ? "Working…"
                  : dialog === "confirm"
                    ? "Confirm donation"
                    : "Delete request"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </DonationRequestPageShell>
  );
}
