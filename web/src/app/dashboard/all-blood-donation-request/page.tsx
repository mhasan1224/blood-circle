import type { Metadata } from "next";

import DonationRequestListPage from "@/features/donation-requests/donation-request-list-page";

export const metadata: Metadata = {
  title: "All donation requests | Blood Circle",
  description: "Review and manage all blood donation requests.",
};

// Opt out of Next.js instant-navigation validation for this route. The page
// is a Server Component that renders a client component using Framer Motion,
// Sonner, and data-fetching effects which Next.js cannot validate for instant
// navigation in development. This does not affect server-side rendering or
// the production build.
export const instant = false;

export default function AllBloodDonationRequestsRoute() {
  return <DonationRequestListPage mode="all" />;
}
