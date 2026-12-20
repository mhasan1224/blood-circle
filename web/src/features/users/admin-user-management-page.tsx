"use client";

import { useEffect, useState } from "react";
import { Toaster, toast } from "sonner";

import { ApiClientError } from "@/lib/api-client";
import {
  getAdminUsers,
  getOwnUserProfile,
  promoteManagedUserRole,
  updateManagedUserStatus,
  type AdminUserList,
} from "./user-profile-api";
import type {
  AccountStatus,
  UserProfile,
  UserRole,
} from "./user-profile-types";

const PAGE_SIZE = 10;

const statusOptions: Array<{ value: AccountStatus | "all"; label: string }> = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "blocked", label: "Blocked" },
];

const roleOptions: Array<{ value: UserRole | "all"; label: string }> = [
  { value: "all", label: "All roles" },
  { value: "donor", label: "Donor" },
  { value: "volunteer", label: "Volunteer" },
  { value: "admin", label: "Admin" },
];

const getErrorMessage = (error: unknown) =>
  error instanceof ApiClientError
    ? error.message
    : "Unable to load users. Please try again.";

function LoadingUsers() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading users"
      className="space-y-3"
    >
      {[0, 1, 2, 3].map((row) => (
        <div
          aria-hidden="true"
          className="h-16 animate-pulse rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
          key={row}
        />
      ))}
    </div>
  );
}

function UserActions({
  isActing,
  isSelf,
  onPromote,
  onStatusChange,
  user,
}: {
  isActing: boolean;
  isSelf: boolean;
  onPromote: (user: UserProfile, role: Exclude<UserRole, "donor">) => void;
  onStatusChange: (user: UserProfile, status: AccountStatus) => void;
  user: UserProfile;
}) {
  const actionClass =
    "inline-flex min-h-9 items-center justify-center rounded-md border px-3 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div className="flex flex-wrap gap-2">
      {user.status === "active" ? (
        <button
          aria-label={`Block ${user.name}`}
          className={`${actionClass} border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950`}
          disabled={isActing || isSelf}
          onClick={() => onStatusChange(user, "blocked")}
          title={isSelf ? "You cannot block your own account." : undefined}
          type="button"
        >
          Block
        </button>
      ) : (
        <button
          aria-label={`Unblock ${user.name}`}
          className={`${actionClass} border-emerald-200 text-emerald-800 hover:bg-emerald-50 dark:border-emerald-900 dark:text-emerald-300 dark:hover:bg-emerald-950`}
          disabled={isActing}
          onClick={() => onStatusChange(user, "active")}
          type="button"
        >
          Unblock
        </button>
      )}

      {user.role === "donor" ? (
        <>
          <button
            aria-label={`Promote ${user.name} to volunteer`}
            className={`${actionClass} border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800`}
            disabled={isActing || isSelf}
            onClick={() => onPromote(user, "volunteer")}
            title={isSelf ? "You cannot change your own role." : undefined}
            type="button"
          >
            Promote to volunteer
          </button>
          <button
            aria-label={`Promote ${user.name} to admin`}
            className={`${actionClass} border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800`}
            disabled={isActing || isSelf}
            onClick={() => onPromote(user, "admin")}
            title={isSelf ? "You cannot change your own role." : undefined}
            type="button"
          >
            Promote to admin
          </button>
        </>
      ) : user.role === "volunteer" ? (
        <button
          aria-label={`Promote ${user.name} to admin`}
          className={`${actionClass} border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800`}
          disabled={isActing || isSelf}
          onClick={() => onPromote(user, "admin")}
          title={isSelf ? "You cannot change your own role." : undefined}
          type="button"
        >
          Promote to admin
        </button>
      ) : null}
    </div>
  );
}

export default function AdminUserManagementPage() {
  const [access, setAccess] = useState<
    "checking" | "allowed" | "denied" | "error"
  >("checking");
  const [adminProfileId, setAdminProfileId] = useState<string | null>(null);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [accessRetryKey, setAccessRetryKey] = useState(0);
  const [result, setResult] = useState<AdminUserList | null>(null);
  const [status, setStatus] = useState<AccountStatus | "all">("all");
  const [role, setRole] = useState<UserRole | "all">("all");
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isActing, setIsActing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const verifyAdminAccess = async () => {
      setAccess("checking");
      setAccessError(null);

      try {
        const profile = await getOwnUserProfile(controller.signal);

        if (!controller.signal.aborted) {
          if (profile.role === "admin") {
            setAdminProfileId(profile.id);
            setAccess("allowed");
          } else {
            setAccess("denied");
          }
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setAccessError(getErrorMessage(error));
          setAccess("error");
        }
      }
    };

    void verifyAdminAccess();
    return () => controller.abort();
  }, [accessRetryKey]);

  useEffect(() => {
    if (access !== "allowed") {
      return;
    }

    const controller = new AbortController();

    const loadUsers = async () => {
      setIsLoading(true);
      setLoadError(null);

      try {
        const nextResult = await getAdminUsers({
          ...(status === "all" ? {} : { status }),
          ...(role === "all" ? {} : { role }),
          page,
          limit: PAGE_SIZE,
          signal: controller.signal,
        });

        if (!controller.signal.aborted) {
          setResult(nextResult);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadError(getErrorMessage(error));
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    void loadUsers();
    return () => controller.abort();
  }, [access, page, reloadKey, role, status]);

  const handleStatusFilter = (value: string) => {
    const selected = statusOptions.find((option) => option.value === value);
    setStatus(selected?.value ?? "all");
    setPage(1);
  };

  const handleRoleFilter = (value: string) => {
    const selected = roleOptions.find((option) => option.value === value);
    setRole(selected?.value ?? "all");
    setPage(1);
  };

  const handleStatusChange = async (
    user: UserProfile,
    nextStatus: AccountStatus,
  ) => {
    const action = nextStatus === "blocked" ? "block" : "unblock";
    const detail =
      nextStatus === "blocked"
        ? "They will lose access to protected Blood Circle features."
        : "They will regain access to protected Blood Circle features.";

    if (!window.confirm(`Are you sure you want to ${action} ${user.name}? ${detail}`)) {
      return;
    }

    setIsActing(true);

    try {
      await updateManagedUserStatus(user.id, nextStatus);
      toast.success(
        nextStatus === "blocked"
          ? `${user.name}'s account has been blocked.`
          : `${user.name}'s account has been unblocked.`,
      );
      setReloadKey((current) => current + 1);
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Unable to update the account status. Please try again.",
      );
    } finally {
      setIsActing(false);
    }
  };

  const handleRolePromotion = async (
    user: UserProfile,
    nextRole: Exclude<UserRole, "donor">,
  ) => {
    if (
      !window.confirm(
        `Promote ${user.name} from ${user.role} to ${nextRole}? This role change cannot be undone here.`,
      )
    ) {
      return;
    }

    setIsActing(true);

    try {
      await promoteManagedUserRole(user.id, nextRole);
      toast.success(`${user.name} is now a ${nextRole}.`);
      setReloadKey((current) => current + 1);
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Unable to update the user's role. Please try again.",
      );
    } finally {
      setIsActing(false);
    }
  };

  const users = result?.users ?? [];
  const pagination = result?.pagination;

  return (
    <>
      <Toaster position="top-right" richColors theme="system" />
      <main className="min-h-screen bg-[#F4F7FA] px-4 py-8 text-slate-950 dark:bg-slate-950 dark:text-slate-50 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-7xl">
          <header className="mb-8 border-b border-slate-200 pb-6 dark:border-slate-800">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B93645] dark:text-rose-300">
              Administration
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#142B4A] dark:text-white sm:text-4xl">
              All users
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
              Review account details and manage approved role and access
              changes.
            </p>
          </header>

          {access === "checking" ? (
            <LoadingUsers />
          ) : access === "denied" ? (
            <section
              className="rounded-xl border border-rose-200 bg-white p-8 text-center dark:border-rose-950 dark:bg-slate-900"
              role="alert"
            >
              <h2 className="text-lg font-semibold">Admin access required</h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Your account does not have permission to manage users.
              </p>
            </section>
          ) : access === "error" ? (
            <section
              className="rounded-xl border border-rose-200 bg-white p-8 text-center dark:border-rose-950 dark:bg-slate-900"
              role="alert"
            >
              <h2 className="text-lg font-semibold">
                We couldn&apos;t verify your access
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                {accessError}
              </p>
              <button
                className="mt-5 min-h-10 rounded-md bg-[#142B4A] px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                onClick={() => setAccessRetryKey((current) => current + 1)}
                type="button"
              >
                Try again
              </button>
            </section>
          ) : (
            <>
              <section
                aria-label="User filters"
                className="mb-5 flex flex-wrap items-end gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  Filter by status
                  <select
                    className="mt-1.5 min-h-10 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                    onChange={(event) => handleStatusFilter(event.target.value)}
                    value={status}
                  >
                    {statusOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  Filter by role
                  <select
                    className="mt-1.5 min-h-10 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                    onChange={(event) => handleRoleFilter(event.target.value)}
                    value={role}
                  >
                    {roleOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              </section>

              {isLoading ? (
                <LoadingUsers />
              ) : loadError ? (
                <section
                  className="rounded-xl border border-rose-200 bg-white p-8 text-center dark:border-rose-950 dark:bg-slate-900"
                  role="alert"
                >
                  <h2 className="text-lg font-semibold">
                    We couldn&apos;t load users
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                    {loadError}
                  </p>
                  <button
                    className="mt-5 min-h-10 rounded-md bg-[#142B4A] px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                    onClick={() => setReloadKey((current) => current + 1)}
                    type="button"
                  >
                    Try again
                  </button>
                </section>
              ) : users.length === 0 ? (
                <section className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
                  <h2 className="text-lg font-semibold">No users found</h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                    Try changing or clearing the selected filters.
                  </p>
                </section>
              ) : (
                <>
                  <div
                    aria-label="All users"
                    className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
                    role="region"
                    tabIndex={0}
                  >
                    <table className="w-full min-w-[980px] text-left text-sm">
                      <caption className="sr-only">
                        User profiles and available administrative actions
                      </caption>
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                        <tr>
                          <th className="px-4 py-3 font-semibold" scope="col">
                            User
                          </th>
                          <th className="px-4 py-3 font-semibold" scope="col">
                            Blood group
                          </th>
                          <th className="px-4 py-3 font-semibold" scope="col">
                            District / upazila
                          </th>
                          <th className="px-4 py-3 font-semibold" scope="col">
                            Role
                          </th>
                          <th className="px-4 py-3 font-semibold" scope="col">
                            Status
                          </th>
                          <th className="px-4 py-3 font-semibold" scope="col">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {users.map((user) => {
                          const isSelf = user.id === adminProfileId;

                          return (
                            <tr key={user.id}>
                              <td className="px-4 py-4">
                                <p className="font-medium text-slate-900 dark:text-white">
                                  {user.name}
                                  {isSelf ? (
                                    <span className="ml-2 text-xs text-slate-500">
                                      (you)
                                    </span>
                                  ) : null}
                                </p>
                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                  {user.email}
                                </p>
                              </td>
                              <td className="px-4 py-4">
                                {user.bloodGroup ?? "—"}
                              </td>
                              <td className="px-4 py-4">
                                {[user.district, user.upazila]
                                  .filter(Boolean)
                                  .join(", ") || "—"}
                              </td>
                              <td className="px-4 py-4 capitalize">
                                {user.role}
                              </td>
                              <td className="px-4 py-4">
                                <span
                                  className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize ${
                                    user.status === "active"
                                      ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                                      : "bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-200"
                                  }`}
                                >
                                  {user.status}
                                </span>
                              </td>
                              <td className="px-4 py-4">
                                <UserActions
                                  isActing={isActing}
                                  isSelf={isSelf}
                                  onPromote={(targetUser, nextRole) =>
                                    void handleRolePromotion(
                                      targetUser,
                                      nextRole,
                                    )
                                  }
                                  onStatusChange={(targetUser, nextStatus) =>
                                    void handleStatusChange(
                                      targetUser,
                                      nextStatus,
                                    )
                                  }
                                  user={user}
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-4 flex flex-col gap-3 text-sm text-slate-600 dark:text-slate-300 sm:flex-row sm:items-center sm:justify-between">
                    <p>
                      Showing {users.length} of {pagination?.totalItems ?? 0}{" "}
                      users
                      {pagination && pagination.totalPages > 0
                        ? ` · Page ${pagination.page} of ${pagination.totalPages}`
                        : ""}
                    </p>
                    {pagination && pagination.totalPages > 1 ? (
                      <div className="flex gap-2">
                        <button
                          className="min-h-10 rounded-md border border-slate-300 px-3 font-medium hover:bg-white disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-900"
                          disabled={pagination.page <= 1}
                          onClick={() => setPage((current) => current - 1)}
                          type="button"
                        >
                          Previous
                        </button>
                        <button
                          className="min-h-10 rounded-md border border-slate-300 px-3 font-medium hover:bg-white disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-900"
                          disabled={pagination.page >= pagination.totalPages}
                          onClick={() => setPage((current) => current + 1)}
                          type="button"
                        >
                          Next
                        </button>
                      </div>
                    ) : null}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}
