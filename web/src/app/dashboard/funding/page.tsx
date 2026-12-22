import type { Metadata } from "next";

import FundingPage from "@/features/funding/funding-page";

export const metadata: Metadata = {
  title: "Funding | Blood Circle",
  description: "Make a secure USD contribution through Stripe Checkout.",
};

// Opt out of Next.js instant-navigation validation for this route. The page
// is a Server Component that renders a client component using Framer Motion,
// Sonner, and data-fetching effects which Next.js cannot validate for instant
// navigation in development. This does not affect server-side rendering or
// the production build.
export const instant = false;

export default function DashboardFundingRoute() {
  return <FundingPage returnPath="/dashboard/funding" showNavbar={false} />;
}
