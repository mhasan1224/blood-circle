"use client";

import { Settings, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { getOwnUserProfile } from "@/features/users/user-profile-api";
import type { UserProfile, UserRole } from "@/features/users/user-profile-types";
import { ApiClientError } from "@/lib/api-client";
import { authClient } from "@/lib/auth-client";

type DashboardNavItem = {
  href: string;
  label: string;
  icon?: LucideIcon;
};

const overviewItem = { href: "/dashboard", label: "Overview" };
const browseRequestsItem = {
  href: "/dashboard/browse-requests",
  label: "Browse requests",
};
const fundingItem = { href: "/dashboard/funding", label: "Funding" };
const chatbotItem = { href: "/dashboard/chatbot", label: "Donation assistant" };
const profileItem = { href: "/dashboard/profile", label: "Profile" };
const settingsItem = {
  href: "/dashboard/settings",
  label: "Settings",
  icon: Settings,
};
const allUsersItem = {
  href: "/dashboard/all-users",
  label: "All users",
};
const volunteerApplicationsItem = {
  href: "/dashboard/volunteer-applications",
  label: "Volunteer applications",
};

const allBloodDonationRequestItem = {
  href: "/dashboard/all-blood-donation-request",
  label: "All blood donation requests",
};

const getNavItems = (role: UserRole): DashboardNavItem[] => {
  if (role === "donor") {
    return [
      overviewItem,
      { href: "/dashboard/my-donation-requests", label: "My requests" },
      {
        href: "/dashboard/create-donation-request",
        label: "Create a request",
      },
      browseRequestsItem,
      fundingItem,
      chatbotItem,
      profileItem,
      settingsItem,
    ];
  }

  const managementItems = [
    overviewItem,
    { href: "/dashboard/requests", label: "Manage requests" },
    browseRequestsItem,
    fundingItem,
    chatbotItem,
  ];

  return role === "admin"
    ? [
        ...managementItems,
        allUsersItem,
        volunteerApplicationsItem,
        allBloodDonationRequestItem,
        profileItem,
        settingsItem,
      ]
    : [...managementItems, profileItem, settingsItem];
};

const getProfileErrorMessage = (error: unknown) =>
  error instanceof ApiClientError
    ? error.message
    : "Unable to load your dashboard access. Please try again.";

const isItemActive = (
  item: DashboardNavItem,
  pathname: string,
) => {
  if (item.href === "/dashboard") {
    return pathname === item.href;
  }

  return pathname === item.href || pathname.startsWith(`${item.href}/`);
};

function DashboardSidebarContent({
  isSigningOut,
  items,
  onNavigate,
  onSignOut,
  pathname,
  profile,
}: {
  isSigningOut: boolean;
  items: DashboardNavItem[];
  onNavigate?: () => void;
  onSignOut: () => void;
  pathname: string;
  profile: UserProfile;
}) {
  return (
    <>
      <div className="border-b border-slate-200 px-5 py-6 dark:border-slate-800">
        <Link
          className="inline-flex items-center gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] focus-visible:ring-offset-4 dark:focus-visible:ring-offset-slate-950"
          href="/dashboard"
          onClick={onNavigate}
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
        <div className="mt-6 min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
            {profile.name}
          </p>
          <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
            {profile.email}
          </p>
          <span className="mt-3 inline-flex rounded-full bg-rose-50 px-2.5 py-1 text-xs font-medium capitalize text-rose-800 dark:bg-rose-950 dark:text-rose-200">
            {profile.role}
          </span>
        </div>
      </div>

      <nav
        aria-label="Dashboard navigation"
        className="flex-1 space-y-1 overflow-y-auto px-3 py-5"
      >
        {items.map((item) => {
          const active = isItemActive(item, pathname);
          const Icon = item.icon;

          return (
            <Link
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] ${
                active
                  ? "bg-[#142B4A] text-white"
                  : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              }`}
              href={item.href}
              key={item.href}
              onClick={onNavigate}
            >
              {Icon ? (
                <Icon
                  aria-hidden="true"
                  className="mr-2.5 h-4 w-4 shrink-0"
                />
              ) : null}
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-4 dark:border-slate-800">
        <Link
          className="mb-3 flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-slate-200 dark:hover:bg-slate-800"
          href="/"
          onClick={onNavigate}
        >
          Back to Website
        </Link>
        <button
          className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] disabled:cursor-wait disabled:opacity-60 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
          disabled={isSigningOut}
          onClick={onSignOut}
          type="button"
        >
          {isSigningOut ? "Signing out…" : "Sign out"}
        </button>
      </div>
    </>
  );
}

export default function DashboardLayoutShell({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "/dashboard";
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [mobileNavOpenPath, setMobileNavOpenPath] = useState<string | null>(
    null,
  );
  const [isSigningOut, setIsSigningOut] = useState(false);
  const isMobileNavOpen = mobileNavOpenPath === pathname;

  useEffect(() => {
    const controller = new AbortController();

    const loadProfile = async () => {
      setIsLoading(true);
      setLoadError(null);

      try {
        const currentProfile = await getOwnUserProfile(controller.signal);

        if (!controller.signal.aborted) {
          setProfile(currentProfile);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadError(getProfileErrorMessage(error));
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    void loadProfile();
    return () => controller.abort();
  }, [retryKey]);

  useEffect(() => {
    if (!isMobileNavOpen) {
      return;
    }

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileNavOpenPath(null);
      }
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isMobileNavOpen]);

  useEffect(() => {
    const closeOnHistoryNavigation = () => setMobileNavOpenPath(null);

    window.addEventListener("popstate", closeOnHistoryNavigation);
    return () => window.removeEventListener("popstate", closeOnHistoryNavigation);
  }, []);

  const handleSignOut = async () => {
    if (isSigningOut) {
      return;
    }

    setIsSigningOut(true);

    try {
      const result = await authClient.signOut();

      if (result.error || result.data?.success !== true) {
        toast.error("We couldn't sign you out. Please try again.");
        return;
      }

      router.replace("/login");
      router.refresh();
    } catch {
      toast.error("We couldn't sign you out. Please try again.");
    } finally {
      setIsSigningOut(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen bg-[#F4F7FA] dark:bg-slate-950">
        <aside
          aria-hidden="true"
          className="hidden w-64 shrink-0 animate-pulse border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:block"
        />
        <main
          aria-busy="true"
          aria-label="Loading dashboard navigation"
          className="flex flex-1 items-center justify-center px-4 text-slate-700 dark:text-slate-200"
        >
          <p className="animate-pulse text-sm">Loading your dashboard…</p>
        </main>
      </div>
    );
  }

  if (loadError || !profile) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F4F7FA] px-4 text-slate-950 dark:bg-slate-950 dark:text-slate-50">
        <section
          className="w-full max-w-md rounded-xl border border-rose-200 bg-white p-7 shadow-sm dark:border-rose-950 dark:bg-slate-900"
          role="alert"
        >
          <h1 className="text-lg font-semibold">Dashboard unavailable</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
            {loadError ?? "Your profile could not be loaded."}
          </p>
          <button
            className="mt-5 min-h-10 rounded-lg bg-[#142B4A] px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B]"
            onClick={() => setRetryKey((current) => current + 1)}
            type="button"
          >
            Try again
          </button>
        </section>
      </main>
    );
  }

  const items = getNavItems(profile.role);
  const sidebarContent = {
    isSigningOut,
    items,
    onNavigate: () => setMobileNavOpenPath(null),
    onSignOut: () => void handleSignOut(),
    pathname,
    profile,
  };

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-slate-950 dark:bg-slate-950 dark:text-slate-50 lg:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:flex">
        <DashboardSidebarContent {...sidebarContent} />
      </aside>

      {isMobileNavOpen ? (
        <>
          <button
            aria-label="Close dashboard navigation"
            className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
            onClick={() => setMobileNavOpenPath(null)}
            type="button"
          />
          <aside
            aria-label="Mobile dashboard sidebar"
            className="fixed inset-y-0 left-0 z-50 flex w-[min(84vw,20rem)] flex-col border-r border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900 lg:hidden"
            id="dashboard-mobile-sidebar"
          >
            <DashboardSidebarContent {...sidebarContent} />
          </aside>
        </>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 lg:hidden">
          <Link
            className="inline-flex items-center gap-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B]"
            href="/dashboard"
          >
            <span
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E84D5B] text-xs font-bold text-white"
            >
              BC
            </span>
            <span className="text-sm font-semibold text-[#142B4A] dark:text-white">
              Blood Circle
            </span>
          </Link>
          <button
            aria-controls={
              isMobileNavOpen ? "dashboard-mobile-sidebar" : undefined
            }
            aria-expanded={isMobileNavOpen}
            aria-label={
              isMobileNavOpen
                ? "Close dashboard navigation"
                : "Open dashboard navigation"
            }
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-slate-300 text-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:border-slate-700"
            onClick={() =>
              setMobileNavOpenPath((current) =>
                current === pathname ? null : pathname,
              )
            }
            type="button"
          >
            <span aria-hidden="true">{isMobileNavOpen ? "×" : "☰"}</span>
          </button>
        </header>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
