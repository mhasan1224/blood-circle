"use client";

import Link from "next/link";
import { Toaster } from "sonner";

export default function DonationRequestPageShell({
  children,
  description,
  showBrand = true,
  title,
}: {
  children: React.ReactNode;
  description: string;
  showBrand?: boolean;
  title: string;
}) {
  return (
    <>
      <Toaster position="top-right" richColors theme="system" />
      <main className="min-h-screen bg-[#F4F7FA] px-4 py-8 text-slate-950 dark:bg-slate-950 dark:text-slate-50 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-6xl">
          <header className="mb-8 border-b border-slate-200 pb-6 dark:border-slate-800">
            {showBrand ? (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <Link
                  className="inline-flex items-center gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] focus-visible:ring-offset-4 dark:focus-visible:ring-offset-slate-950"
                  href="/"
                >
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E84D5B] text-sm font-bold text-white"
                  >
                    BC
                  </span>
                  <span className="text-lg font-semibold tracking-tight text-[#142B4A] dark:text-white">
                    Blood Circle
                  </span>
                </Link>
              </div>
            ) : null}
            <div className={showBrand ? "mt-7" : ""}>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B93645] dark:text-rose-300">
                Donation requests
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#142B4A] dark:text-white sm:text-4xl">
                {title}
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
                {description}
              </p>
            </div>
          </header>
          {children}
        </div>
      </main>
    </>
  );
}
