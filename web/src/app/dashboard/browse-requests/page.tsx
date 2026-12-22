import type { Metadata } from "next";

import DonationRequestListPage from "@/features/donation-requests/donation-request-list-page";

export const metadata: Metadata = {
  title: "Browse donation requests | Blood Circle",
  description: "Browse pending blood donation requests from your dashboard.",
};

// Opt out of Next.js instant-navigation validation for this route. The page
// is a Server Component that renders a client component using Framer Motion,
// Sonner, and data-fetching effects which Next.js cannot validate for instant
// navigation in development. This does not affect server-side rendering or
// the production build.
export const instant = false;

export default function DashboardBrowseRequestsRoute() {
  return <DonationRequestListPage mode="public" showBrand={false} />;
}
