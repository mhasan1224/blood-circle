import type { Metadata } from "next";

import ChatbotPage from "@/features/chatbot/chatbot-page";

export const metadata: Metadata = {
  title: "Donation assistant | Blood Circle",
  description:
    "Ask general blood donation education questions with the Blood Circle donation assistant.",
};

// Opt out of Next.js instant-navigation validation for this route. The page
// is a Server Component that renders a client component using Framer Motion
// and Sonner, which Next.js cannot validate for instant navigation in
// development. This does not affect server-side rendering or the production
// build.
export const instant = false;

export default function DashboardChatbotRoute() {
  return <ChatbotPage />;
}
