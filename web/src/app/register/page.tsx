import type { Metadata } from "next";

import AuthPageShell from "@/features/auth/auth-page-shell";
import RegisterForm from "@/features/auth/register-form";

export const metadata: Metadata = {
  title: "Create an account | Blood Circle",
  description: "Create your Blood Circle donor profile.",
};

export default function RegisterPage() {
  return (
    <AuthPageShell
      description="Create an account and keep your donor details ready to share."
      title="Join Blood Circle"
      variant="register"
    >
      <RegisterForm />
    </AuthPageShell>
  );
}
