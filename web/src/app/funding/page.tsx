import type { Metadata } from "next";

import FundingPage from "@/features/funding/funding-page";

export const metadata: Metadata = {
  title: "Funding | Blood Circle",
  description: "Make a secure USD contribution through Stripe Checkout.",
};

export default function FundingRoute() {
  return <FundingPage />;
}
