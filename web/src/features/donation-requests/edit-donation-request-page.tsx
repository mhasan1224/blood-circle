"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { getOwnUserProfile } from "@/features/users/user-profile-api";
import type { UserProfile } from "@/features/users/user-profile-types";
import { ApiClientError } from "@/lib/api-client";
import {
  getDonationRequest,
  updateDonationRequest,
} from "./donation-request-api";
import DonationRequestForm from "./donation-request-form";
import DonationRequestPageShell from "./donation-request-page-shell";
import type {
  DonationRequestDetails,
  DonationRequestFields,
  DonationRequestFormValues,
} from "./donation-request-types";

const getErrorMessage = (error: unknown) =>
  error instanceof ApiClientError
    ? error.message
    : "Unable to load this donation request. Please try again.";

const toFormValues = (
  request: DonationRequestDetails,
): DonationRequestFormValues => ({
  recipientName: request.recipientName,
  recipientDistrict: request.recipientDistrict,
  recipientUpazila: request.recipientUpazila,
  hospitalName: request.hospitalName,
  fullAddress: request.fullAddress,
  bloodGroup: request.bloodGroup,
  donationDate: request.donationDate,
  donationTime: request.donationTime,
  requestMessage: request.requestMessage,
});

export default function EditDonationRequestPage({
  requestId,
}: {
  requestId: string;
}) {
  const router = useRouter();
  const [request, setRequest] = useState<DonationRequestDetails | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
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

  const canEdit =
    request &&
    profile &&
    profile.role === "donor" &&
    typeof request.requesterName === "string" &&
    typeof request.requesterEmail === "string" &&
    profile.email === request.requesterEmail &&
    request.status === "pending";

  return (
    <DonationRequestPageShell
      description="Update request details while preserving the original requester and status."
      showBrand={false}
      title="Edit donation request"
    >
      {isLoading ? (
        <div
          aria-busy="true"
          aria-label="Loading donation request"
          className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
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
      ) : canEdit && request ? (
        <DonationRequestForm
          initialValues={toFormValues(request)}
          onSave={async (fields) => {
            const locationUnchanged =
              fields.recipientDistrict === request.recipientDistrict &&
              fields.recipientUpazila === request.recipientUpazila;
            let updates: Partial<DonationRequestFields> = fields;

            if (locationUnchanged) {
              const {
                recipientDistrict: _district,
                recipientUpazila: _upazila,
                ...nonLocationFields
              } = fields;
              void _district;
              void _upazila;
              updates = nonLocationFields;
            }

            const updated = await updateDonationRequest(request.id, updates);
            return updated.id;
          }}
          onSuccess={(id) => {
            if (id) {
              router.replace(
                `/dashboard/donation-requests/${encodeURIComponent(id)}`,
              );
            }
          }}
          requester={{
            name: request.requesterName ?? "",
            email: request.requesterEmail ?? "",
          }}
          submitLabel="Save changes"
          successMessage="Donation request updated."
        />
      ) : (
        <div className="rounded-xl border border-amber-200 bg-white p-7 dark:border-amber-900 dark:bg-slate-900" role="alert">
          <h2 className="font-semibold">This request cannot be edited</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Only the requester of a pending request can edit its details.
          </p>
          <Link
            className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-[#142B4A] px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B]"
            href={`/dashboard/donation-requests/${encodeURIComponent(requestId)}`}
          >
            Return to request
          </Link>
        </div>
      )}
    </DonationRequestPageShell>
  );
}
