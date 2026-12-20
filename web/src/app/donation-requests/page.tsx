import type { Metadata } from "next";

import DonationRequestListPage from "@/features/donation-requests/donation-request-list-page";

export const metadata: Metadata = {
  title: "Pending donation requests | Blood Circle",
  description: "Browse public summaries of pending blood donation requests.",
};

export default function PublicDonationRequestsRoute() {
  return <DonationRequestListPage mode="public" />;
}
