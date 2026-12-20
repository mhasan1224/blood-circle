import type { Metadata } from "next";
import AdminUserManagementPage from "@/features/users/admin-user-management-page";

export const metadata: Metadata = {
  title: "All users | Blood Circle",
  description: "Manage Blood Circle user accounts and role promotions.",
};

export default function AllUsersPage() {
  return <AdminUserManagementPage />;
}
