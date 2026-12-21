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
  REGISTRATION_BLOOD_GROUPS,
  validateRegistration,
  type RegistrationErrors,
  type RegistrationField,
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
};

export default function RegisterForm() {
  const router = useRouter();
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submissionInFlight = useRef(false);

  const updateValue = (field: RegistrationField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (submissionInFlight.current || isUploadingAvatar) {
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

  return (
    <form className="space-y-5" noValidate onSubmit={handleSubmit}>
      <fieldset className="space-y-5" disabled={isSubmitting}>
        <div>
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

        <div>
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

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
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

          <div>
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
        </div>

        <AvatarUploadField
          disabled={isSubmitting}
          helperText="Optional. JPEG, PNG, WebP, or GIF up to 2 MB."
          id="register-avatar"
          label="Profile photo"
          onChange={setAvatarUrl}
          onUploadingChange={setIsUploadingAvatar}
          uploadFile={uploadRegistrationAvatar}
          value={avatarUrl}
        />

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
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
        </div>

        <LocationSelector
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
      </fieldset>

      <button
        className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-[#142B4A] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1d3d65] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70 dark:focus-visible:ring-offset-slate-950"
        disabled={isSubmitting || isUploadingAvatar}
        type="submit"
      >
        {isSubmitting ? "Creating account…" : "Create account"}
      </button>

      <p className="text-center text-sm text-slate-600 dark:text-slate-300">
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
