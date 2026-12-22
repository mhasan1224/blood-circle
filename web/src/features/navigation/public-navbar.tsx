"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { toast } from "sonner";

import ThemedToaster from "@/components/themed-toaster";
import { getOwnUserProfile } from "@/features/users/user-profile-api";
import type { UserProfile } from "@/features/users/user-profile-types";
import { authClient } from "@/lib/auth-client";

type ProfileLoadStatus = "loading" | "loaded" | "error";
type ProfileLoadResult = {
  userId: string;
  status: ProfileLoadStatus;
  profile: UserProfile | null;
};

const getInitials = (name: string) => {
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => Array.from(part)[0] ?? "")
    .join("")
    .toUpperCase();

  return initials || "BC";
};

const getImgBbAvatarUrl = (value: string | null | undefined) => {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);

    if (
      url.protocol !== "https:" ||
      url.hostname !== "i.ibb.co" ||
      url.username ||
      url.password
    ) {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
};

function ProfileAvatar({
  imageUrl,
  name,
  onImageError,
}: {
  imageUrl: string | null;
  name: string;
  onImageError: () => void;
}) {
  return (
    <span
      aria-label={
        imageUrl ? "Profile avatar" : `Profile initials ${getInitials(name)}`
      }
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#142B4A] text-sm font-semibold text-white"
      role="img"
    >
      {imageUrl ? (
        <Image
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover"
          height={40}
          onError={onImageError}
          src={imageUrl}
          unoptimized
          width={40}
        />
      ) : (
        <span aria-hidden="true">{getInitials(name)}</span>
      )}
    </span>
  );
}

export default function PublicNavbar() {
  const { data: session, isPending: isSessionPending } =
    authClient.useSession();
  const router = useRouter();
  const [profileResult, setProfileResult] =
    useState<ProfileLoadResult | null>(null);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [isMobileNavigationOpen, setIsMobileNavigationOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [failedAvatarKey, setFailedAvatarKey] = useState<string | null>(null);
  const signOutInFlight = useRef(false);
  const accountButtonRef = useRef<HTMLButtonElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const mobileButtonRef = useRef<HTMLButtonElement>(null);
  const focusLastMenuItem = useRef(false);
  const sessionUserId = session?.user?.id;
  const isAuthenticated = !isSessionPending && Boolean(session?.user);

  useEffect(() => {
    if (isSessionPending || !sessionUserId) {
      return;
    }

    const controller = new AbortController();

    void getOwnUserProfile(controller.signal)
      .then((currentProfile) => {
        if (!controller.signal.aborted) {
          setProfileResult({
            userId: sessionUserId,
            status: "loaded",
            profile: currentProfile,
          });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setProfileResult({
            userId: sessionUserId,
            status: "error",
            profile: null,
          });
        }
      });

    return () => controller.abort();
  }, [isSessionPending, sessionUserId]);

  const currentProfileResult =
    profileResult?.userId === sessionUserId ? profileResult : null;
  const profile =
    currentProfileResult?.status === "loaded"
      ? currentProfileResult.profile
      : null;
  const profileLoadState = isSessionPending
    ? "idle"
    : currentProfileResult?.status ?? (sessionUserId ? "loading" : "idle");

  useEffect(() => {
    if (!isAccountMenuOpen) {
      return;
    }

    const items =
      accountMenuRef.current?.querySelectorAll<HTMLElement>(
        '[role="menuitem"]:not([disabled])',
      );

    if (!items?.length) {
      return;
    }

    const item = focusLastMenuItem.current
      ? items[items.length - 1]
      : items[0];
    item?.focus();
    focusLastMenuItem.current = false;
  }, [isAccountMenuOpen]);

  useEffect(() => {
    if (!isMobileNavigationOpen) {
      return;
    }

    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMobileNavigationOpen(false);
        mobileButtonRef.current?.focus();
      }
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isMobileNavigationOpen]);

  const displayName =
    profile?.name || session?.user?.name || "Blood Circle member";
  const avatarUrl = getImgBbAvatarUrl(profile?.avatar);
  const avatarKey = avatarUrl ? `${sessionUserId}:${avatarUrl}` : null;
  const displayedAvatarUrl =
    avatarUrl && avatarKey !== failedAvatarKey ? avatarUrl : null;

  const closeMobileNavigation = () => setIsMobileNavigationOpen(false);

  const handleAccountMenuKeyDown = (
    event: ReactKeyboardEvent<HTMLDivElement>,
  ) => {
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        '[role="menuitem"]:not([disabled])',
      ),
    );

    if (!items.length) {
      return;
    }

    const activeIndex = items.indexOf(
      document.activeElement as HTMLElement,
    );
    let nextIndex = activeIndex;

    if (event.key === "Escape") {
      event.preventDefault();
      setIsAccountMenuOpen(false);
      accountButtonRef.current?.focus();
      return;
    }

    if (event.key === "ArrowDown") {
      nextIndex = (activeIndex + 1) % items.length;
    } else if (event.key === "ArrowUp") {
      nextIndex = (activeIndex - 1 + items.length) % items.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = items.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    items[nextIndex]?.focus();
  };

  const handleSignOut = async () => {
    if (signOutInFlight.current) {
      return;
    }

    signOutInFlight.current = true;
    setIsSigningOut(true);

    try {
      const result = await authClient.signOut();

      if (result.error || result.data?.success !== true) {
        toast.error("We couldn't sign you out. Please try again.");
        return;
      }

      toast.success("You're signed out.");
      setIsAccountMenuOpen(false);
      setIsMobileNavigationOpen(false);
      router.replace("/");
      router.refresh();
    } catch {
      toast.error("We couldn't sign you out. Please try again.");
    } finally {
      signOutInFlight.current = false;
      setIsSigningOut(false);
    }
  };

  const renderProfileAvatar = () => (
    <ProfileAvatar
      imageUrl={displayedAvatarUrl}
      name={displayName}
      onImageError={() => {
        if (avatarKey) {
          setFailedAvatarKey(avatarKey);
        }
      }}
    />
  );

  return (
    <>
      <header className="border-b border-slate-200/80 bg-white/90 dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-5 px-5 sm:px-8">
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

          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-7 md:flex"
          >
            <Link
              className="text-sm font-medium text-slate-600 transition hover:text-[#142B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-slate-300 dark:hover:text-white"
              href="/donation-requests"
            >
              Browse requests
            </Link>
            <Link
              className="text-sm font-medium text-slate-600 transition hover:text-[#142B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-slate-300 dark:hover:text-white"
              href="/search-donors"
            >
              Search Donors
            </Link>
            <Link
              className="text-sm font-medium text-slate-600 transition hover:text-[#142B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-slate-300 dark:hover:text-white"
              href="/funding"
            >
              Funding
            </Link>
            <Link
              className="text-sm font-medium text-slate-600 transition hover:text-[#142B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-slate-300 dark:hover:text-white"
              href="/#how-it-works"
            >
              How it works
            </Link>
            <Link
              className="text-sm font-medium text-slate-600 transition hover:text-[#142B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-slate-300 dark:hover:text-white"
              href="/#our-approach"
            >
              Our approach
            </Link>
          </nav>

          <div className="hidden items-center gap-2 sm:gap-3 md:flex">
            {isSessionPending ? (
              <span className="text-sm text-slate-500" role="status">
                Checking session…
              </span>
            ) : isAuthenticated ? (
              <div className="relative">
                <button
                  aria-controls="public-account-menu"
                  aria-expanded={isAccountMenuOpen}
                  aria-haspopup="menu"
                  aria-label={
                    isAccountMenuOpen
                      ? "Close account menu"
                      : "Open account menu"
                  }
                  className="inline-flex min-h-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
                  onClick={() => setIsAccountMenuOpen((open) => !open)}
                  onKeyDown={(event) => {
                    if (
                      event.key === "ArrowDown" ||
                      event.key === "ArrowUp"
                    ) {
                      event.preventDefault();
                      focusLastMenuItem.current = event.key === "ArrowUp";
                      setIsAccountMenuOpen(true);
                    }
                  }}
                  ref={accountButtonRef}
                  type="button"
                >
                  {renderProfileAvatar()}
                </button>
                {isAccountMenuOpen ? (
                  <div
                    aria-label="Account options"
                    className="absolute right-0 z-50 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900"
                    id="public-account-menu"
                    onKeyDown={handleAccountMenuKeyDown}
                    ref={accountMenuRef}
                    role="menu"
                  >
                    {profileLoadState === "error" ? (
                      <p
                        className="px-3 py-2 text-xs text-slate-500 dark:text-slate-400"
                        role="status"
                      >
                        Profile details unavailable; showing initials.
                      </p>
                    ) : null}
                    <Link
                      className="flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-slate-200 dark:hover:bg-slate-800"
                      href="/dashboard"
                      onClick={() => setIsAccountMenuOpen(false)}
                      role="menuitem"
                      tabIndex={-1}
                    >
                      Dashboard
                    </Link>
                    <Link
                      className="flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-slate-200 dark:hover:bg-slate-800"
                      href="/dashboard/profile"
                      onClick={() => setIsAccountMenuOpen(false)}
                      role="menuitem"
                      tabIndex={-1}
                    >
                      Profile
                    </Link>
                    <button
                      className="flex min-h-10 w-full items-center rounded-lg px-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] disabled:cursor-wait disabled:opacity-60 dark:text-slate-200 dark:hover:bg-slate-800"
                      disabled={isSigningOut}
                      onClick={() => void handleSignOut()}
                      role="menuitem"
                      tabIndex={-1}
                      type="button"
                    >
                      {isSigningOut ? "Signing out…" : "Sign out"}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <>
                <Link
                  className="inline-flex min-h-10 items-center justify-center rounded-lg px-3 text-sm font-semibold text-[#142B4A] transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-slate-100 dark:hover:bg-slate-900 sm:px-4"
                  href="/login"
                >
                  Sign in
                </Link>
                <Link
                  className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#142B4A] px-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1d3d65] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950 sm:px-4"
                  href="/register"
                >
                  Join Blood Circle
                </Link>
              </>
            )}
          </div>

          <button
            aria-controls="mobile-public-navigation"
            aria-expanded={isMobileNavigationOpen}
            aria-label={
              isMobileNavigationOpen
                ? "Close navigation menu"
                : "Open navigation menu"
            }
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-slate-300 text-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:border-slate-700 md:hidden"
            onClick={() =>
              setIsMobileNavigationOpen((isOpen) => !isOpen)
            }
            ref={mobileButtonRef}
            type="button"
          >
            <span aria-hidden="true">
              {isMobileNavigationOpen ? "×" : "☰"}
            </span>
          </button>
        </div>

        {isMobileNavigationOpen ? (
          <nav
            aria-label="Mobile main navigation"
            className="space-y-1 border-t border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-950 md:hidden"
            id="mobile-public-navigation"
          >
            <Link
              className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-slate-200 dark:hover:bg-slate-800"
              href="/donation-requests"
              onClick={closeMobileNavigation}
            >
              Browse requests
            </Link>
            <Link
              className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-slate-200 dark:hover:bg-slate-800"
              href="/search-donors"
              onClick={closeMobileNavigation}
            >
              Search Donors
            </Link>
            <Link
              className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-slate-200 dark:hover:bg-slate-800"
              href="/funding"
              onClick={closeMobileNavigation}
            >
              Funding
            </Link>
            <Link
              className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-slate-200 dark:hover:bg-slate-800"
              href="/#how-it-works"
              onClick={closeMobileNavigation}
            >
              How it works
            </Link>
            <Link
              className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-slate-200 dark:hover:bg-slate-800"
              href="/#our-approach"
              onClick={closeMobileNavigation}
            >
              Our approach
            </Link>

            {isSessionPending ? (
              <p className="px-3 py-3 text-sm text-slate-500" role="status">
                Checking session…
              </p>
            ) : isAuthenticated ? (
              <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
                <div className="flex items-center gap-3 px-3 py-2">
                  {renderProfileAvatar()}
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Your account
                    </p>
                    {profileLoadState === "loading" ? (
                      <p
                        className="text-xs text-slate-500 dark:text-slate-400"
                        role="status"
                      >
                        Loading profile…
                      </p>
                    ) : profileLoadState === "error" ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Profile unavailable; using initials.
                      </p>
                    ) : null}
                  </div>
                </div>
                <Link
                  className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-slate-200 dark:hover:bg-slate-800"
                  href="/dashboard"
                  onClick={closeMobileNavigation}
                >
                  Dashboard
                </Link>
                <Link
                  className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-slate-200 dark:hover:bg-slate-800"
                  href="/dashboard/profile"
                  onClick={closeMobileNavigation}
                >
                  Profile
                </Link>
                <button
                  className="mt-1 flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] disabled:cursor-wait disabled:opacity-60 dark:text-slate-200 dark:hover:bg-slate-800"
                  disabled={isSigningOut}
                  onClick={() => void handleSignOut()}
                  type="button"
                >
                  {isSigningOut ? "Signing out…" : "Sign out"}
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <Link
                  className="flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-[#142B4A] hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-slate-100 dark:hover:bg-slate-900"
                  href="/login"
                  onClick={closeMobileNavigation}
                >
                  Sign in
                </Link>
                <Link
                  className="flex min-h-11 items-center justify-center rounded-lg bg-[#142B4A] px-3 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B]"
                  href="/register"
                  onClick={closeMobileNavigation}
                >
                  Join Blood Circle
                </Link>
              </div>
            )}
          </nav>
        ) : null}
      </header>

      {profileLoadState === "loading" ? (
        <span className="sr-only" role="status">
          Loading your profile details.
        </span>
      ) : null}
      {isAuthenticated && profileLoadState === "error" ? (
        <span className="sr-only" role="status">
          Profile details are unavailable; showing your session initials.
        </span>
      ) : null}
      <ThemedToaster />
    </>
  );
}
