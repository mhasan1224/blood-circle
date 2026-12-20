import type { Metadata } from "next";

import PublicNavbar from "@/features/navigation/public-navbar";
import DonorSearchPage from "@/features/donor-search/donor-search-page";

export const metadata: Metadata = {
  title: "Search blood donors | Blood Circle",
  description:
    "Search active Blood Circle donor profiles by blood group and location.",
};

export default function SearchDonorsRoute() {
  return (
    <>
      <PublicNavbar />
      <DonorSearchPage />
    </>
  );
}
