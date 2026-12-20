import type { ReactNode } from "react";

import AuthSessionGuard from "@/features/auth/auth-session-guard";
import DashboardLayoutShell from "@/features/dashboard/dashboard-layout-shell";

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <AuthSessionGuard>
      <DashboardLayoutShell>{children}</DashboardLayoutShell>
    </AuthSessionGuard>
  );
}
