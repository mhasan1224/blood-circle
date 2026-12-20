import { Suspense } from "react";
import type { Metadata } from "next";

import EditDonationRequestPage from "@/features/donation-requests/edit-donation-request-page";

export const metadata: Metadata = {
  title: "Edit donation request | Blood Circle",
  description: "Edit eligible donation request details.",
};

export default function EditDonationRequestRoute({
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
      <ResolvedEditDonationRequestRoute params={params} />
    </Suspense>
  );
}

async function ResolvedEditDonationRequestRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <EditDonationRequestPage requestId={id} />;
}
