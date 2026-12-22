import type { Metadata } from "next";
import DonationRequestDashboardPage from "@/features/donation-requests/donation-request-dashboard-page";

export const metadata: Metadata = {
  title: "Dashboard | Blood Circle",
  description: "Review recent donation requests and account actions.",
};

// Opt out of Next.js instant-navigation validation for this route. The page
// is a Server Component that renders a client component using Framer Motion,
// Sonner, and data-fetching effects which Next.js cannot validate for instant
// navigation in development. This does not affect server-side rendering or
// the production build.
export const instant = false;

export default function DashboardPage() {
  return <DonationRequestDashboardPage />;
}
