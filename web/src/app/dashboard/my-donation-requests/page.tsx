import type { Metadata } from "next";

import DonationRequestListPage from "@/features/donation-requests/donation-request-list-page";

export const metadata: Metadata = {
  title: "My donation requests | Blood Circle",
  description: "View and filter your donation requests.",
};

export default function MyDonationRequestsRoute() {
  return <DonationRequestListPage mode="mine" />;
}
