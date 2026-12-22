"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { authClient } from "@/lib/auth-client";
import {
  AUTH_ERROR_CLASS,
  AUTH_FIELD_CLASS,
  AUTH_LABEL_CLASS,
} from "./auth-page-shell";
import LocationSelector from "@/features/location/location-selector";
import AvatarUploadField from "@/features/uploads/avatar-upload-field";
import { uploadRegistrationAvatar } from "@/features/uploads/avatar-upload-api";
import { getAuthErrorMessage } from "./auth-errors";
import {
  AuthOrDivider,
  GoogleAuthButton,
  useGoogleOAuth,
} from "./google-oauth";
import {
  REGISTRATION_BLOOD_GROUPS,
  validateRegistration,
  type RegistrationErrors,
  type RegistrationField,
  type RegistrationRole,
  type RegistrationValues,
} from "./auth-validation";

const INITIAL_VALUES: RegistrationValues = {
  name: "",
  email: "",
  password: "",
  confirmPassword: "",
  bloodGroup: "",
  divisionCode: "",
  district: "",
  upazila: "",
  registrationRole: "donor",
};

export default function RegisterForm() {
  const router = useRouter();
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submissionInFlight = useRef(false);
  const {
    isGoogleSubmitting,
    isGoogleOAuthInFlight,
    startGoogleOAuth,
  } = useGoogleOAuth("registration");

  const isBusy = isSubmitting || isGoogleSubmitting;

  const updateValue = (field: RegistrationField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const updateRegistrationRole = (role: RegistrationRole) => {
    setValues((current) => ({ ...current, registrationRole: role }));
    setErrors((current) => {
      const next = { ...current };
      delete next.registrationRole;
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (
      submissionInFlight.current ||
      isUploadingAvatar ||
      isGoogleOAuthInFlight()
    ) {
      return;
    }

    const validationErrors = validateRegistration(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      toast.error("Please review the highlighted registration details.");
      return;
    }

    submissionInFlight.current = true;
    setIsSubmitting(true);

    try {
      const registrationPayload = {
        name: values.name,
        email: values.email,
        password: values.password,
        confirmPassword: values.confirmPassword,
        bloodGroup: values.bloodGroup,
        divisionCode: values.divisionCode,
        district: values.district,
        upazila: values.upazila,
        registrationRole: values.registrationRole,
        ...(avatarUrl ? { image: avatarUrl } : {}),
      };
      const registrationResult =
        await authClient.signUp.email(registrationPayload);

      if (registrationResult.error) {
        toast.error(
          getAuthErrorMessage(registrationResult.error, "registration"),
        );
        return;
      }

      let sessionResult: Awaited<ReturnType<typeof authClient.getSession>>;
      try {
        sessionResult = await authClient.getSession();
      } catch {
        toast.error(
          "Your account was created, but we couldn't verify your session. Please sign in.",
        );
        router.replace("/login");
        return;
      }

      if (sessionResult.error || !sessionResult.data) {
        toast.error(
          "Your account was created, but we couldn't verify your session. Please sign in.",
        );
        router.replace("/login");
        return;
      }

      authClient.hydrateSession(sessionResult.data);
      toast.success("Your account is ready.");
      router.replace("/dashboard/profile");
    } catch (error) {
      toast.error(getAuthErrorMessage(error, "registration"));
    } finally {
      submissionInFlight.current = false;
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignUp = async () => {
    if (submissionInFlight.current || isUploadingAvatar) {
      return;
    }

    await startGoogleOAuth();
  };

  return (
    <form className="space-y-2.5" noValidate onSubmit={handleSubmit}>
      <GoogleAuthButton
        disabled={isBusy || isUploadingAvatar}
        isPending={isGoogleSubmitting}
        onClick={() => void handleGoogleSignUp()}
      />

      <AuthOrDivider />

      <fieldset
        className="grid grid-cols-1 gap-x-4 gap-y-2.5 sm:grid-cols-2"
        disabled={isBusy}
      >
        <div className="min-w-0">
          <label className={AUTH_LABEL_CLASS} htmlFor="register-name">
            Full name
          </label>
          <input
            aria-describedby={errors.name ? "register-name-error" : undefined}
            aria-invalid={Boolean(errors.name)}
            autoComplete="name"
            className={AUTH_FIELD_CLASS}
            id="register-name"
            maxLength={100}
            minLength={2}
            onChange={(event) => updateValue("name", event.target.value)}
            required
            value={values.name}
          />
          {errors.name ? (
            <p className={AUTH_ERROR_CLASS} id="register-name-error">
              {errors.name}
            </p>
          ) : null}
        </div>

        <div className="min-w-0">
          <label className={AUTH_LABEL_CLASS} htmlFor="register-email">
            Email address
          </label>
          <input
            aria-describedby={errors.email ? "register-email-error" : undefined}
            aria-invalid={Boolean(errors.email)}
            autoComplete="email"
            className={AUTH_FIELD_CLASS}
            id="register-email"
            onChange={(event) => updateValue("email", event.target.value)}
            required
            type="email"
            value={values.email}
          />
          {errors.email ? (
            <p className={AUTH_ERROR_CLASS} id="register-email-error">
              {errors.email}
            </p>
          ) : null}
        </div>

        <fieldset
          aria-describedby={
            errors.registrationRole
              ? "register-role-error"
              : "register-role-helper"
          }
          className="min-w-0 rounded-lg border border-slate-200 p-2 dark:border-slate-700 sm:col-span-2"
        >
          <legend className={`${AUTH_LABEL_CLASS} px-1`}>
            I want to register as
          </legend>
          <div className="mt-1 grid gap-2 sm:grid-cols-2">
            <label
              className={`flex cursor-pointer items-start gap-2.5 rounded-md border p-2 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#E84D5B] ${
                values.registrationRole === "donor"
                  ? "border-[#142B4A] bg-slate-50 dark:border-slate-400 dark:bg-slate-900"
                  : "border-slate-200 dark:border-slate-700"
              }`}
              htmlFor="register-role-donor"
            >
              <input
                checked={values.registrationRole === "donor"}
                className="mt-0.5 h-4 w-4 accent-[#142B4A]"
                id="register-role-donor"
                name="registrationRole"
                onChange={() => updateRegistrationRole("donor")}
                required
                type="radio"
                value="donor"
              />
              <span>
                <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                  Donor
                </span>
                <span className="mt-0.5 block text-xs leading-4 text-slate-600 dark:text-slate-300">
                  Donate blood and respond to donation requests.
                </span>
              </span>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-2.5 rounded-md border p-2 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#E84D5B] ${
                values.registrationRole === "volunteer"
                  ? "border-[#142B4A] bg-slate-50 dark:border-slate-400 dark:bg-slate-900"
                  : "border-slate-200 dark:border-slate-700"
              }`}
              htmlFor="register-role-volunteer"
            >
              <input
                checked={values.registrationRole === "volunteer"}
                className="mt-0.5 h-4 w-4 accent-[#142B4A]"
                id="register-role-volunteer"
                name="registrationRole"
                onChange={() => updateRegistrationRole("volunteer")}
                type="radio"
                value="volunteer"
              />
              <span>
                <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                  Volunteer
                </span>
                <span className="mt-0.5 block text-xs leading-4 text-slate-600 dark:text-slate-300">
                  Help manage donation requests once approved.
                </span>
              </span>
            </label>
          </div>
          <p
            className="mt-1 text-[11px] leading-4 text-slate-600 dark:text-slate-300 sm:text-xs"
            id="register-role-helper"
          >
            Volunteer accounts start with donor access and a pending volunteer
            application until an administrator approves it.
          </p>
          {errors.registrationRole ? (
            <p className={AUTH_ERROR_CLASS} id="register-role-error">
              {errors.registrationRole}
            </p>
          ) : null}
        </fieldset>

        <div className="min-w-0">
          <label className={AUTH_LABEL_CLASS} htmlFor="register-password">
            Password
          </label>
          <input
            aria-describedby={
              errors.password ? "register-password-error" : undefined
            }
            aria-invalid={Boolean(errors.password)}
            autoComplete="new-password"
            className={AUTH_FIELD_CLASS}
            id="register-password"
            maxLength={128}
            minLength={8}
            onChange={(event) => updateValue("password", event.target.value)}
            required
            type="password"
            value={values.password}
          />
          {errors.password ? (
            <p className={AUTH_ERROR_CLASS} id="register-password-error">
              {errors.password}
            </p>
          ) : null}
        </div>

        <div className="min-w-0">
          <label
            className={AUTH_LABEL_CLASS}
            htmlFor="register-confirm-password"
          >
            Confirm password
          </label>
          <input
            aria-describedby={
              errors.confirmPassword
                ? "register-confirm-password-error"
                : undefined
            }
            aria-invalid={Boolean(errors.confirmPassword)}
            autoComplete="new-password"
            className={AUTH_FIELD_CLASS}
            id="register-confirm-password"
            onChange={(event) =>
              updateValue("confirmPassword", event.target.value)
            }
            required
            type="password"
            value={values.confirmPassword}
          />
          {errors.confirmPassword ? (
            <p
              className={AUTH_ERROR_CLASS}
              id="register-confirm-password-error"
            >
              {errors.confirmPassword}
            </p>
          ) : null}
        </div>

        <div className="min-w-0">
          <label className={AUTH_LABEL_CLASS} htmlFor="register-blood-group">
            Blood group
          </label>
          <select
            aria-describedby={
              errors.bloodGroup ? "register-blood-group-error" : undefined
            }
            aria-invalid={Boolean(errors.bloodGroup)}
            className={AUTH_FIELD_CLASS}
            id="register-blood-group"
            onChange={(event) =>
              updateValue("bloodGroup", event.target.value)
            }
            required
            value={values.bloodGroup}
          >
            <option value="">Select a group</option>
            {REGISTRATION_BLOOD_GROUPS.map((bloodGroup) => (
              <option key={bloodGroup} value={bloodGroup}>
                {bloodGroup}
              </option>
            ))}
          </select>
          {errors.bloodGroup ? (
            <p className={AUTH_ERROR_CLASS} id="register-blood-group-error">
              {errors.bloodGroup}
            </p>
          ) : null}
        </div>

        <AvatarUploadField
          compact
          disabled={isBusy}
          helperText="Optional. JPEG, PNG, WebP, GIF, max 2 MB."
          id="register-avatar"
          label="Profile photo"
          onChange={setAvatarUrl}
          onUploadingChange={setIsUploadingAvatar}
          uploadFile={uploadRegistrationAvatar}
          value={avatarUrl}
        />

        <div className="min-w-0 sm:col-span-2">
          <LocationSelector
            compact
            district={values.district}
            divisionCode={values.divisionCode}
            errorClassName={AUTH_ERROR_CLASS}
            errors={errors}
            idPrefix="register"
            labelClassName={AUTH_LABEL_CLASS}
            onDistrictChange={(value) => {
              updateValue("district", value);
              updateValue("upazila", "");
            }}
            onDivisionChange={(value) => {
              updateValue("divisionCode", value);
              updateValue("district", "");
              updateValue("upazila", "");
            }}
            onUpazilaChange={(value) => updateValue("upazila", value)}
            required
            selectClassName={AUTH_FIELD_CLASS}
            upazila={values.upazila}
          />
        </div>
      </fieldset>

      <button
        className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[#142B4A] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1d3d65] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70 dark:focus-visible:ring-offset-slate-950 lg:min-h-10"
        disabled={isBusy || isUploadingAvatar}
        type="submit"
      >
        {isSubmitting ? "Creating account…" : "Create account"}
      </button>

      <p className="text-center text-sm leading-5 text-slate-600 dark:text-slate-300">
        Already have an account?{" "}
        <Link
          className="font-semibold text-[#142B4A] underline decoration-[#E84D5B] underline-offset-4 hover:text-[#B93645] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-white"
          href="/login"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
