import type { Metadata } from "next";
import DonationRequestDashboardPage from "@/features/donation-requests/donation-request-dashboard-page";

export const metadata: Metadata = {
  title: "Dashboard | Blood Circle",
  description: "Review recent donation requests and account actions.",
};

export default function DashboardPage() {
  return <DonationRequestDashboardPage />;
}
