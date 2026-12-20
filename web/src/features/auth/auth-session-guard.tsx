"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";

export default function AuthSessionGuard({
  children,
}: {
  children: ReactNode;
}) {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  useEffect(() => {
    if (!isPending && !session) {
      router.replace("/login");
    }
  }, [isPending, router, session]);

  if (isPending) {
    return (
      <main
        aria-busy="true"
        aria-label="Checking your session"
        className="flex min-h-screen items-center justify-center bg-[#F4F7FA] px-4 text-slate-700 dark:bg-slate-950 dark:text-slate-200"
      >
        <p className="animate-pulse text-sm">Checking your session…</p>
      </main>
    );
  }

  if (!session) {
    return (
      <main
        aria-live="polite"
        className="flex min-h-screen items-center justify-center bg-[#F4F7FA] px-4 text-slate-700 dark:bg-slate-950 dark:text-slate-200"
      >
        <p className="text-sm">Redirecting to sign in…</p>
      </main>
    );
  }

  return children;
}
