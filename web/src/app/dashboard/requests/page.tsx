import type { Metadata } from "next";

import DonationRequestListPage from "@/features/donation-requests/donation-request-list-page";

export const metadata: Metadata = {
  title: "Manage donation requests | Blood Circle",
  description: "Review and filter donation requests.",
};

export default function ManageDonationRequestsRoute() {
  return <DonationRequestListPage mode="all" />;
}
