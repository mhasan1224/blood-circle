import type { Metadata } from "next";

import CreateDonationRequestPage from "@/features/donation-requests/create-donation-request-page";

export const metadata: Metadata = {
  title: "Create a donation request | Blood Circle",
  description: "Create a blood donation request.",
};

// Opt out of Next.js instant-navigation validation for this route. The page
// is a Server Component that renders a client component using Framer Motion,
// Sonner, and data-fetching effects which Next.js cannot validate for instant
// navigation in development. This does not affect server-side rendering or
// the production build.
export const instant = false;

export default function CreateDonationRequestRoute() {
  return <CreateDonationRequestPage />;
}
