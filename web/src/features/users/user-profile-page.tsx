"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";

import ThemedToaster from "@/components/themed-toaster";
import { ApiClientError } from "@/lib/api-client";
import LocationSelector from "@/features/location/location-selector";
import AvatarUploadField from "@/features/uploads/avatar-upload-field";
import { uploadOwnProfileAvatar } from "@/features/uploads/avatar-upload-api";
import {
  getOwnUserProfile,
  updateOwnUserProfile,
} from "./user-profile-api";
import {
  BLOOD_GROUPS,
  type ProfileField,
  type ProfileFieldErrors,
  type ProfileFormValues,
  type UserProfile,
} from "./user-profile-types";
import {
  getChangedProfileValues,
  getProfileFormValues,
  validateProfileUpdate,
} from "./user-profile-validation";
import { getSafeAvatarUrl } from "./user-profile-avatar";
import VolunteerApplicationCard from "./volunteer-application-card";

const AVATAR_FRAME_CLASS =
  "flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border border-rose-200 bg-rose-50 text-3xl font-semibold text-rose-700 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200";

const FIELD_CLASS =
  "mt-2 h-11 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm text-zinc-950 shadow-sm outline-none transition focus-visible:border-rose-500 focus-visible:ring-2 focus-visible:ring-rose-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100";

const LABEL_CLASS = "text-sm font-medium text-zinc-800 dark:text-zinc-200";

const getInitials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

const getLoadErrorMessage = (error: unknown) =>
  error instanceof ApiClientError
    ? error.message
    : "Unable to load your profile. Please try again.";

function LoadingProfile() {
  return (
    <div
      aria-label="Loading profile"
      aria-busy="true"
      className="grid gap-6 lg:grid-cols-[minmax(250px,0.8fr)_minmax(0,1.7fr)]"
    >
      <div className="h-72 animate-pulse rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
      <div className="h-[34rem] animate-pulse rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
    </div>
  );
}

function ProfileError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      className="rounded-xl border border-rose-200 bg-white p-8 text-center shadow-sm dark:border-rose-950 dark:bg-zinc-900"
      role="alert"
    >
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-200">
        !
      </div>
      <h2 className="mt-4 text-lg font-semibold text-zinc-950 dark:text-white">
        We couldn&apos;t load your profile
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        {message}
      </p>
      <button
        className="mt-6 inline-flex min-h-10 items-center justify-center rounded-md bg-rose-700 px-4 text-sm font-medium text-white transition hover:bg-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:opacity-60 dark:focus-visible:ring-offset-zinc-950"
        onClick={onRetry}
        type="button"
      >
        Try again
      </button>
    </div>
  );
}

export default function UserProfilePage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [values, setValues] = useState<ProfileFormValues>({
    name: "",
    bloodGroup: "",
    divisionCode: "",
    district: "",
    upazila: "",
  });
  const [fieldErrors, setFieldErrors] = useState<ProfileFieldErrors>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const loadProfile = async () => {
      setIsLoading(true);
      setLoadError(null);

      try {
        const currentProfile = await getOwnUserProfile(controller.signal);

        if (!controller.signal.aborted) {
          setProfile(currentProfile);
          setValues(getProfileFormValues(currentProfile));
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadError(getLoadErrorMessage(error));
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    void loadProfile();
    return () => controller.abort();
  }, [reloadKey]);

  const handleValueChange = useCallback(
    (field: ProfileField, value: string) => {
      setValues((current) => ({ ...current, [field]: value }));
      setFieldErrors((current) => {
        const next = { ...current };
        delete next[field];
        return next;
      });
    },
    [],
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!profile || isSaving || isUploadingAvatar) {
      return;
    }

    const changes = getChangedProfileValues(profile, values);

    if (Object.keys(changes).length === 0) {
      toast.info("Your profile has no changes to save.");
      return;
    }

    const validation = validateProfileUpdate(changes);

    if (!validation.success) {
      setFieldErrors(validation.errors);
      toast.error("Please review the highlighted fields.");
      return;
    }

    setFieldErrors({});
    setIsSaving(true);

    try {
      const updatedProfile = await updateOwnUserProfile(validation.data);
      setProfile(updatedProfile);
      setValues(getProfileFormValues(updatedProfile));
      toast.success("Your profile has been updated.");
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Unable to update your profile. Please try again.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleAvatarUpload = async (file: File) => {
    const result = await uploadOwnProfileAvatar(file);
    setProfile(result.user);
    return result.url;
  };

  const resetChanges = () => {
    if (profile) {
      setValues(getProfileFormValues(profile));
      setFieldErrors({});
    }
  };

  const hasChanges = profile
    ? Object.keys(getChangedProfileValues(profile, values)).length > 0
    : false;
  const avatarUrl = getSafeAvatarUrl(profile?.avatar ?? null);

  return (
    <>
      <ThemedToaster />
      <main className="min-h-screen bg-zinc-50 px-4 py-10 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-6xl">
          <header className="mb-8 flex flex-col gap-5 border-b border-zinc-200 pb-7 dark:border-zinc-800 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rose-700 dark:text-rose-300">
                Account settings
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
                Your profile
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                Keep your donor details current so your Blood Circle profile
                reflects the information you choose to share.
              </p>
            </div>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Personal information
            </p>
          </header>

          {isLoading ? (
            <LoadingProfile />
          ) : loadError ? (
            <ProfileError
              message={loadError}
              onRetry={() => setReloadKey((key) => key + 1)}
            />
          ) : profile ? (
            <motion.div
              animate={{ opacity: 1, y: 0 }}
              className="grid items-start gap-6 lg:grid-cols-[minmax(250px,0.8fr)_minmax(0,1.7fr)]"
              initial={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.28, ease: "easeOut" }}
            >
              <div className="space-y-6">
                <aside className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-7">
                  <div className="flex items-center gap-4 lg:flex-col lg:items-start">
                    <div className={AVATAR_FRAME_CLASS}>
                      {avatarUrl ? (
                        <Image
                          alt={`${profile.name}'s avatar`}
                          className="h-full w-full object-cover"
                          height={96}
                          referrerPolicy="no-referrer"
                          src={avatarUrl}
                          unoptimized
                          width={96}
                        />
                      ) : (
                        <span aria-hidden="true">{getInitials(profile.name)}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-semibold text-zinc-950 dark:text-white">
                        {profile.name}
                      </h2>
                      <p className="mt-1 break-all text-sm text-zinc-600 dark:text-zinc-400">
                        {profile.email}
                      </p>
                    </div>
                  </div>

                  <div className="mt-7 border-t border-zinc-100 pt-5 dark:border-zinc-800">
                    <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                      Account access
                    </p>
                    <dl className="mt-4 space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-sm text-zinc-600 dark:text-zinc-400">
                          Role
                        </dt>
                        <dd className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium capitalize text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                          {profile.role}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-sm text-zinc-600 dark:text-zinc-400">
                          Status
                        </dt>
                        <dd className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium capitalize text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                          {profile.status}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <p className="mt-6 border-t border-zinc-100 pt-5 text-xs leading-5 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                    Your role and account status are managed by Blood Circle and
                    cannot be changed here.
                  </p>
                </aside>
                <VolunteerApplicationCard
                  onProfileUpdated={setProfile}
                  profile={profile}
                />
              </div>

              <section className="rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <div className="border-b border-zinc-100 px-6 py-5 dark:border-zinc-800 sm:px-8">
                  <h2 className="text-lg font-semibold">Profile information</h2>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                    Update the details used on your application profile.
                  </p>
                </div>

                <form
                  className="space-y-7 px-6 py-6 sm:px-8 sm:py-8"
                  noValidate
                  onSubmit={handleSubmit}
                >
                  <AvatarUploadField
                    disabled={isSaving}
                    helperText="JPEG, PNG, WebP, or GIF up to 2 MB. Avatar changes are saved automatically."
                    id="profile-avatar"
                    label="Profile photo"
                    onChange={(url) =>
                      setProfile((current) =>
                        current ? { ...current, avatar: url } : current,
                      )
                    }
                    onUploadingChange={setIsUploadingAvatar}
                    uploadFile={handleAvatarUpload}
                    value={profile.avatar}
                  />

                  <div className="grid gap-6 sm:grid-cols-2">
                    <div>
                      <label className={LABEL_CLASS} htmlFor="profile-name">
                        Full name
                      </label>
                      <input
                        aria-invalid={Boolean(fieldErrors.name)}
                        aria-describedby={
                          fieldErrors.name ? "profile-name-error" : undefined
                        }
                        autoComplete="name"
                        className={FIELD_CLASS}
                        id="profile-name"
                        maxLength={100}
                        minLength={2}
                        name="name"
                        onChange={(event) =>
                          handleValueChange("name", event.target.value)
                        }
                        required
                        value={values.name}
                      />
                      {fieldErrors.name ? (
                        <p
                          className="mt-1.5 text-xs text-rose-700 dark:text-rose-300"
                          id="profile-name-error"
                        >
                          {fieldErrors.name}
                        </p>
                      ) : null}
                    </div>

                    <div>
                      <label className={LABEL_CLASS} htmlFor="profile-email">
                        Email address
                      </label>
                      <input
                        autoComplete="email"
                        className={`${FIELD_CLASS} bg-zinc-50 text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400`}
                        id="profile-email"
                        name="email"
                        readOnly
                        value={profile.email}
                      />
                      <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                        Email cannot be changed from profile settings.
                      </p>
                    </div>

                    <div>
                      <label className={LABEL_CLASS} htmlFor="profile-blood-group">
                        Blood group
                      </label>
                      <select
                        aria-invalid={Boolean(fieldErrors.bloodGroup)}
                        aria-describedby={
                          fieldErrors.bloodGroup
                            ? "profile-blood-group-error"
                            : undefined
                        }
                        className={FIELD_CLASS}
                        id="profile-blood-group"
                        name="bloodGroup"
                        onChange={(event) =>
                          handleValueChange("bloodGroup", event.target.value)
                        }
                        value={values.bloodGroup}
                      >
                        <option value="">Select your blood group</option>
                        {BLOOD_GROUPS.map((bloodGroup) => (
                          <option key={bloodGroup} value={bloodGroup}>
                            {bloodGroup}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.bloodGroup ? (
                        <p
                          className="mt-1.5 text-xs text-rose-700 dark:text-rose-300"
                          id="profile-blood-group-error"
                        >
                          {fieldErrors.bloodGroup}
                        </p>
                      ) : null}
                    </div>

                  </div>

                  <LocationSelector
                    district={values.district}
                    divisionCode={values.divisionCode}
                    errorClassName="mt-1.5 text-xs text-rose-700 dark:text-rose-300"
                    errors={fieldErrors}
                    idPrefix="profile"
                    labelClassName={LABEL_CLASS}
                    onDistrictChange={(value) => {
                      handleValueChange("district", value);
                      handleValueChange("upazila", "");
                    }}
                    onDivisionChange={(value) => {
                      handleValueChange("divisionCode", value);
                      handleValueChange("district", "");
                      handleValueChange("upazila", "");
                    }}
                    onUpazilaChange={(value) =>
                      handleValueChange("upazila", value)
                    }
                    selectClassName={FIELD_CLASS}
                    upazila={values.upazila}
                  />

                  <div className="flex flex-col-reverse gap-3 border-t border-zinc-100 pt-6 dark:border-zinc-800 sm:flex-row sm:justify-end">
                    <button
                      className="inline-flex min-h-11 items-center justify-center rounded-md border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:focus-visible:ring-offset-zinc-900"
                      disabled={!hasChanges || isSaving || isUploadingAvatar}
                      onClick={resetChanges}
                      type="button"
                    >
                      Reset changes
                    </button>
                    <button
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-rose-700 px-5 text-sm font-medium text-white shadow-sm transition hover:bg-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-offset-zinc-900"
                      disabled={!hasChanges || isSaving || isUploadingAvatar}
                      type="submit"
                    >
                      {isSaving ? (
                        <>
                          <span
                            aria-hidden="true"
                            className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                          />
                          Saving…
                        </>
                      ) : (
                        "Save changes"
                      )}
                    </button>
                  </div>
                </form>
              </section>
            </motion.div>
          ) : null}
        </div>
      </main>
    </>
  );
}
