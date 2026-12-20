import type { Metadata } from "next";

import DonationRequestListPage from "@/features/donation-requests/donation-request-list-page";

export const metadata: Metadata = {
  title: "Browse donation requests | Blood Circle",
  description: "Browse pending blood donation requests from your dashboard.",
};

export default function DashboardBrowseRequestsRoute() {
  return <DonationRequestListPage mode="public" showBrand={false} />;
}
