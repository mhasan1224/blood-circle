import { Suspense } from "react";
import type { Metadata } from "next";

import DonationRequestDetailPage from "@/features/donation-requests/donation-request-detail-page";

export const metadata: Metadata = {
  title: "Donation request | Blood Circle",
  description: "View an authorized donation request.",
};

export default function DonationRequestDetailRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main
          aria-busy="true"
          className="flex min-h-screen items-center justify-center bg-[#F4F7FA] text-slate-700 dark:bg-slate-950 dark:text-slate-200"
        >
          Loading donation request…
        </main>
      }
    >
      <ResolvedDonationRequestRoute params={params} />
    </Suspense>
  );
}

async function ResolvedDonationRequestRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <DonationRequestDetailPage requestId={id} />;
}
