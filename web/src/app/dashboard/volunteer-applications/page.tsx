import type { Metadata } from "next";
import AdminVolunteerApplicationsPage from "@/features/users/admin-volunteer-applications-page";

export const metadata: Metadata = {
  title: "Volunteer applications | Blood Circle",
  description: "Review donor applications for volunteer access.",
};

// Opt out of Next.js instant-navigation validation for this route. The page
// is a Server Component that renders a client component using Framer Motion
// through shared UI, Sonner, and data-fetching effects which Next.js cannot
// validate for instant navigation in development. This does not affect
// server-side rendering or the production build.
export const instant = false;

export default function VolunteerApplicationsPage() {
  return <AdminVolunteerApplicationsPage />;
}
