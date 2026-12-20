import type { Metadata } from "next";

import AuthPageShell from "@/features/auth/auth-page-shell";
import LoginForm from "@/features/auth/login-form";

export const metadata: Metadata = {
  title: "Sign in | Blood Circle",
  description: "Sign in to your Blood Circle account.",
};

export default function LoginPage() {
  return (
    <AuthPageShell
      description="Sign in to review and manage your Blood Circle profile."
      title="Welcome back"
    >
      <LoginForm />
    </AuthPageShell>
  );
}
