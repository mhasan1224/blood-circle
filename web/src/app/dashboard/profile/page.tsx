import type { Metadata } from "next";
import UserProfilePage from "@/features/users/user-profile-page";

export const metadata: Metadata = {
  title: "Your profile | Blood Circle",
  description: "View and update your Blood Circle profile.",
};

export default function ProfilePage() {
  return <UserProfilePage />;
}
