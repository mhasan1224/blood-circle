import type { Metadata } from "next";
import SettingsPage from "@/features/settings/settings-page";

export const metadata: Metadata = {
  title: "Settings | Blood Circle",
  description: "Manage your Blood Circle application preferences.",
};

// Opt out of Next.js instant-navigation validation for this route. The page
// is a Server Component that renders a client component using next-themes,
// which Next.js cannot validate for instant navigation in development. This
// does not affect server-side rendering or the production build.
export const instant = false;

export default function DashboardSettingsPage() {
  return <SettingsPage />;
}
