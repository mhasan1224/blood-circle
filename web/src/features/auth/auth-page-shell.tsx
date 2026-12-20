"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { Toaster } from "sonner";

export const AUTH_FIELD_CLASS =
  "mt-2 h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-950 shadow-sm outline-none transition placeholder:text-slate-400 focus-visible:border-[#E84D5B] focus-visible:ring-2 focus-visible:ring-[#E84D5B]/25 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";

export const AUTH_LABEL_CLASS =
  "text-sm font-medium text-slate-800 dark:text-slate-200";

export const AUTH_ERROR_CLASS =
  "mt-1.5 text-xs text-rose-700 dark:text-rose-300";

const IMAGE_ALT =
  "Illustrative photograph of a blood donation in a clinic; it does not depict a Blood Circle user.";

export default function AuthPageShell({
  children,
  description,
  title,
}: {
  children: React.ReactNode;
  description: string;
  title: string;
}) {
  return (
    <>
      <Toaster position="top-right" richColors theme="system" />
      <main className="min-h-screen bg-[#F4F7FA] text-slate-950 dark:bg-slate-950 dark:text-slate-50">
        <div className="mx-auto grid min-h-screen w-full max-w-[1600px] grid-cols-1 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
          <section className="order-2 flex items-center justify-center px-5 py-10 sm:px-8 lg:order-1 lg:px-12 lg:py-14 xl:px-20">
            <div className="w-full max-w-md">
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

              <motion.div
                animate={{ opacity: 1, y: 0 }}
                className="mt-9 sm:mt-12"
                initial={{ opacity: 0, y: 12 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
              >
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B93645] dark:text-rose-300">
                  A community built on care
                </p>
                <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#142B4A] dark:text-white sm:text-4xl">
                  {title}
                </h1>
                <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                  {description}
                </p>
                <div className="mt-8">{children}</div>
              </motion.div>
            </div>
          </section>

          <aside className="relative order-1 h-56 overflow-hidden bg-[#142B4A] lg:order-2 lg:h-full lg:min-h-screen">
            <Image
              alt={IMAGE_ALT}
              className="object-cover"
              fill
              priority
              sizes="(min-width: 1024px) 54vw, 100vw"
              src="/images/blood-donation-clinic.jpg"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#142B4A]/90 via-[#142B4A]/15 to-[#142B4A]/10"
            />
            <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-8 lg:p-10">
              <p className="max-w-lg text-lg font-medium leading-7 sm:text-2xl sm:leading-9">
                Every act of care can make a difference.
              </p>
              <p className="mt-2 text-xs text-white/80">
                Illustrative photo by{" "}
                <a
                  className="underline decoration-white/60 underline-offset-2 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  href="https://www.pexels.com/photo/blood-donation-process-in-a-clinic-setting-37553387/"
                  rel="noreferrer"
                  target="_blank"
                >
                  Tahir Xəlfəquliyev on Pexels
                </a>
              </p>
            </div>
          </aside>
        </div>
      </main>
    </>
  );
}
