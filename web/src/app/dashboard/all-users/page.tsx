import type { Metadata } from "next";
import AdminUserManagementPage from "@/features/users/admin-user-management-page";

export const metadata: Metadata = {
  title: "All users | Blood Circle",
  description: "Manage Blood Circle user accounts and role promotions.",
};

// Opt out of Next.js instant-navigation validation for this route. The page
// is a Server Component that renders a client component using Framer Motion,
// Sonner, and data-fetching effects which Next.js cannot validate for instant
// navigation in development. This does not affect server-side rendering or
// the production build.
export const instant = false;

export default function AllUsersPage() {
  return <AdminUserManagementPage />;
}
