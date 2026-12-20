import type { Metadata } from "next";

import CreateDonationRequestPage from "@/features/donation-requests/create-donation-request-page";

export const metadata: Metadata = {
  title: "Create a donation request | Blood Circle",
  description: "Create a blood donation request.",
};

export default function CreateDonationRequestRoute() {
  return <CreateDonationRequestPage />;
}
