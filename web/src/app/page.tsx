import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import FeaturedDonationRequests from "@/features/home/featured-donation-requests";
import HomeContactSection from "@/features/home/home-contact-section";
import PublicNavbar from "@/features/navigation/public-navbar";

export const metadata: Metadata = {
  title: "Blood Circle | Connecting Donors. Saving Lives.",
  description:
    "Connect with blood donors across Bangladesh, browse pending blood donation requests, and support voluntary donation.",
};

const STEPS = [
  {
    number: "01",
    title: "Create your profile",
    description:
      "Sign up with your name and email, then add your blood group and area.",
  },
  {
    number: "02",
    title: "Keep details current",
    description:
      "Review and update the profile information you choose to provide.",
  },
  {
    number: "03",
    title: "Stay ready to help",
    description:
      "Keep your details close so you are prepared when you choose to donate.",
  },
];

const PRINCIPLES = [
  {
    title: "Clear by design",
    description:
      "Your profile separates editable personal details from account-managed access information.",
  },
  {
    title: "Built around people",
    description:
      "Blood Circle is designed to make it easier to keep donor information organized.",
  },
  {
    title: "A thoughtful first step",
    description:
      "Select canonical Bangladesh divisions, districts, and upazilas so donors and recipients connect accurately.",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-[#F4F7FA] text-slate-950 dark:bg-slate-950 dark:text-slate-50">
      <PublicNavbar />

      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-40 top-12 h-80 w-80 rounded-full bg-rose-200/40 blur-3xl dark:bg-rose-950/30"
        />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16 lg:py-24">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-white/80 px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#B93645] shadow-sm dark:border-rose-900 dark:bg-slate-900 dark:text-rose-300">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-[#E84D5B]"
              />
              A community centered on care
            </p>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.08] tracking-tight text-[#142B4A] dark:text-white sm:text-5xl lg:text-6xl">
              Be ready to give.
              <span className="mt-2 block text-[#B93645] dark:text-rose-300">
                Be there for someone.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 dark:text-slate-300 sm:text-lg sm:leading-8">
              Blood Circle helps you keep your donor details organized in one
              place, so you can choose to step forward when the moment comes.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link
                className="inline-flex min-h-12 items-center justify-center rounded-lg bg-[#E84D5B] px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-[#d33e4c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
                href="/register"
              >
                Join as Donor
              </Link>
              <Link
                className="inline-flex min-h-12 items-center justify-center rounded-lg bg-[#142B4A] px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1d3d65] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
                href="/search-donors"
              >
                Search Donors
              </Link>
              <Link
                className="inline-flex min-h-12 items-center justify-center rounded-lg border border-slate-300 bg-white px-6 text-sm font-semibold text-[#142B4A] transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
                href="/login"
              >
                Sign in
              </Link>
            </div>
            <Link
              className="mt-4 inline-flex min-h-10 items-center rounded-md text-sm font-semibold text-[#B93645] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-rose-300"
              href="/donation-requests"
            >
              Browse public pending requests
            </Link>
            <p className="mt-5 max-w-lg text-xs leading-5 text-slate-500 dark:text-slate-400">
              Blood donation is a personal choice. Blood Circle provides a
              place to manage your profile; it does not offer medical advice.
            </p>
          </div>

          <figure className="relative mx-auto w-full max-w-2xl">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] bg-[#142B4A] shadow-2xl shadow-[#142B4A]/15 ring-1 ring-slate-900/5 dark:ring-white/10">
              <Image
                alt="Illustrative photo showing the blood donation process in a clinic; not a Blood Circle donor."
                className="object-cover"
                fill
                priority
                sizes="(min-width: 1024px) 52vw, 100vw"
                src="/images/blood-donation-clinic.jpg"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#142B4A]/65 via-transparent to-white/5"
              />
              <figcaption className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 text-white sm:p-7">
                <span className="max-w-sm text-sm font-medium leading-6 sm:text-base">
                  An illustrative image of the care behind blood donation.
                </span>
                <span
                  aria-hidden="true"
                  className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/50 bg-white/15 backdrop-blur sm:flex"
                >
                  <span className="h-3 w-3 rounded-full bg-[#E84D5B]" />
                </span>
              </figcaption>
            </div>
            <p className="mt-3 text-right text-xs text-slate-500 dark:text-slate-400">
              Photo by{" "}
              <a
                className="underline underline-offset-2 hover:text-[#142B4A] dark:hover:text-white"
                href="https://www.pexels.com/photo/blood-donation-process-in-a-clinic-setting-37553387/"
                rel="noreferrer"
                target="_blank"
              >
                Tahir Xəlfəquliyev on Pexels
              </a>
            </p>
          </figure>
        </div>
      </section>

      <section
        className="border-y border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-900/50 sm:py-20"
        id="how-it-works"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B93645] dark:text-rose-300">
              A simple place to start
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#142B4A] dark:text-white sm:text-4xl">
              Make your readiness personal.
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-600 dark:text-slate-300">
              Set up the information that matters to you, and keep it current
              as your details change.
            </p>
          </div>

          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {STEPS.map((step) => (
              <li
                className="rounded-2xl border border-slate-200 bg-[#F4F7FA] p-6 dark:border-slate-800 dark:bg-slate-950 sm:p-7"
                key={step.number}
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-rose-100 text-sm font-bold text-[#B93645] dark:bg-rose-950 dark:text-rose-300">
                  {step.number}
                </span>
                <h3 className="mt-5 text-lg font-semibold text-[#142B4A] dark:text-white">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                  {step.description}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <FeaturedDonationRequests />

      <section
        className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.8fr_1.2fr]"
        id="our-approach"
      >
        <div className="max-w-md">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B93645] dark:text-rose-300">
            Our approach
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#142B4A] dark:text-white sm:text-4xl">
            Thoughtful details matter.
          </h2>
          <p className="mt-4 text-base leading-7 text-slate-600 dark:text-slate-300">
            A useful profile should be clear about what you can manage and what
            the service manages for you.
          </p>
        </div>

        <ul className="grid gap-4 sm:grid-cols-2">
          {PRINCIPLES.map((principle, index) => (
            <li
              className={`rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 ${
                index === PRINCIPLES.length - 1 ? "sm:col-span-2" : ""
              }`}
              key={principle.title}
            >
              <span
                aria-hidden="true"
                className="inline-flex h-2.5 w-2.5 rounded-full bg-[#E84D5B]"
              />
              <h3 className="mt-4 text-base font-semibold text-[#142B4A] dark:text-white">
                {principle.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                {principle.description}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <HomeContactSection />

      <section className="bg-[#142B4A] px-5 py-14 text-white sm:px-8 sm:py-16">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rose-200">
              Start with your profile
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
              Keep your donor details close at hand.
            </h2>
          </div>
          <Link
            className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-lg bg-white px-6 text-sm font-semibold text-[#142B4A] transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#142B4A]"
            href="/register"
          >
            Join as Donor
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white px-5 py-12 dark:border-slate-800 dark:bg-slate-950 sm:px-8">
        <div className="mx-auto grid max-w-7xl gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <Link
              className="inline-flex items-center gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B]"
              href="/"
            >
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E84D5B] text-xs font-bold text-white"
              >
                BC
              </span>
              <span className="text-base font-semibold tracking-tight text-[#142B4A] dark:text-white">
                Blood Circle
              </span>
            </Link>
            <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Connecting Donors. Saving Lives.
            </p>
          </div>

          <nav aria-label="Footer explore navigation">
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#142B4A] dark:text-white">
              Explore
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
              <li>
                <Link
                  className="hover:text-[#142B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:hover:text-white"
                  href="/donation-requests"
                >
                  Browse requests
                </Link>
              </li>
              <li>
                <Link
                  className="hover:text-[#142B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:hover:text-white"
                  href="/search-donors"
                >
                  Search Donors
                </Link>
              </li>
              <li>
                <Link
                  className="hover:text-[#142B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:hover:text-white"
                  href="/funding"
                >
                  Funding
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label="Footer guide navigation">
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#142B4A] dark:text-white">
              Guide
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
              <li>
                <Link
                  className="hover:text-[#142B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:hover:text-white"
                  href="/#how-it-works"
                >
                  How it works
                </Link>
              </li>
              <li>
                <Link
                  className="hover:text-[#142B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:hover:text-white"
                  href="/#our-approach"
                >
                  Our approach
                </Link>
              </li>
              <li>
                <Link
                  className="hover:text-[#142B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:hover:text-white"
                  href="/#contact"
                >
                  Contact
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label="Footer account navigation">
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#142B4A] dark:text-white">
              Account
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
              <li>
                <Link
                  className="hover:text-[#142B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:hover:text-white"
                  href="/register"
                >
                  Join as Donor
                </Link>
              </li>
              <li>
                <Link
                  className="hover:text-[#142B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:hover:text-white"
                  href="/login"
                >
                  Sign in
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        <div className="mx-auto mt-10 flex max-w-7xl flex-col gap-2 border-t border-slate-200 pt-6 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>Blood Circle — a community centered on care.</p>
          <p>Blood Circle does not offer medical advice.</p>
        </div>
      </footer>
    </main>
  );
}
