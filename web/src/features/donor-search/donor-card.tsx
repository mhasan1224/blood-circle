"use client";

import Image from "next/image";
import { useState } from "react";

import { getSafeAvatarUrl } from "@/features/users/user-profile-avatar";
import type { PublicDonor } from "./donor-search-api";

const getInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "D";

export default function DonorCard({ donor }: { donor: PublicDonor }) {
  const avatarUrl = getSafeAvatarUrl(donor.avatar);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const displayedAvatarUrl =
    avatarUrl && failedAvatarUrl !== avatarUrl ? avatarUrl : null;
  const initials = getInitials(donor.name);

  return (
    <article className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-4">
        <div
          aria-label={
            displayedAvatarUrl
              ? `Avatar of ${donor.name}`
              : `Profile initials ${initials}`
          }
          className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-rose-200 bg-rose-50 text-lg font-semibold text-rose-700 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200"
          role="img"
        >
          {displayedAvatarUrl ? (
            <Image
              alt=""
              className="h-full w-full object-cover"
              fill
              onError={() => setFailedAvatarUrl(displayedAvatarUrl)}
              referrerPolicy="no-referrer"
              sizes="64px"
              src={displayedAvatarUrl}
              unoptimized
            />
          ) : (
            initials
          )}
        </div>
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold text-slate-950 dark:text-white">
            {donor.name}
          </h2>
          <span className="mt-1 inline-flex rounded-full bg-rose-50 px-3 py-1 text-sm font-semibold text-rose-700 dark:bg-rose-950 dark:text-rose-200">
            {donor.bloodGroup ?? "Blood group not provided"}
          </span>
        </div>
      </div>
      <dl className="mt-5 grid gap-3 border-t border-slate-100 pt-4 text-sm dark:border-slate-800">
        <div>
          <dt className="font-medium text-slate-500 dark:text-slate-400">
            District
          </dt>
          <dd className="mt-1 text-slate-800 dark:text-slate-200">
            {donor.district ?? "Not provided"}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-slate-500 dark:text-slate-400">
            Upazila
          </dt>
          <dd className="mt-1 text-slate-800 dark:text-slate-200">
            {donor.upazila ?? "Not provided"}
          </dd>
        </div>
      </dl>
    </article>
  );
}
