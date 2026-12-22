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
import { getAuthErrorMessage } from "./auth-errors";
import {
  AuthOrDivider,
  GoogleAuthButton,
  useGoogleOAuth,
} from "./google-oauth";
import {
  validateLogin,
  type LoginErrors,
  type LoginField,
  type LoginValues,
} from "./auth-validation";

const INITIAL_VALUES: LoginValues = {
  email: "",
  password: "",
};

export default function LoginForm() {
  const router = useRouter();
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const submissionInFlight = useRef(false);
  const {
    isGoogleSubmitting,
    isGoogleOAuthInFlight,
    startGoogleOAuth,
  } = useGoogleOAuth("sign-in");

  const isBusy = isSubmitting || isGoogleSubmitting;

  const updateValue = (field: LoginField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (submissionInFlight.current || isGoogleOAuthInFlight()) {
      return;
    }

    const validationErrors = validateLogin(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      toast.error("Please enter a valid email and password.");
      return;
    }

    submissionInFlight.current = true;
    setIsSubmitting(true);

    try {
      const result = await authClient.signIn.email({
        email: values.email,
        password: values.password,
      });

      if (result.error) {
        toast.error(getAuthErrorMessage(result.error, "sign-in"));
        return;
      }

      let sessionResult: Awaited<ReturnType<typeof authClient.getSession>>;
      try {
        sessionResult = await authClient.getSession();
      } catch {
        toast.error(
          "Sign-in succeeded, but we couldn't verify your session. Please try again.",
        );
        return;
      }

      if (sessionResult.error || !sessionResult.data) {
        toast.error(
          "Sign-in succeeded, but we couldn't verify your session. Please try again.",
        );
        return;
      }

      authClient.hydrateSession(sessionResult.data);
      toast.success("You're signed in.");
      router.replace("/dashboard");
    } catch (error) {
      toast.error(getAuthErrorMessage(error, "sign-in"));
    } finally {
      submissionInFlight.current = false;
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (submissionInFlight.current) {
      return;
    }

    await startGoogleOAuth();
  };

  return (
    <form className="space-y-3" noValidate onSubmit={handleSubmit}>
      <fieldset className="space-y-3" disabled={isBusy}>
        <div>
          <label className={AUTH_LABEL_CLASS} htmlFor="login-email">
            Email address
          </label>
          <input
            aria-describedby={errors.email ? "login-email-error" : undefined}
            aria-invalid={Boolean(errors.email)}
            autoComplete="email"
            className={AUTH_FIELD_CLASS}
            id="login-email"
            onChange={(event) => updateValue("email", event.target.value)}
            required
            type="email"
            value={values.email}
          />
          {errors.email ? (
            <p className={AUTH_ERROR_CLASS} id="login-email-error">
              {errors.email}
            </p>
          ) : null}
        </div>

        <div>
          <div className="flex items-center justify-between gap-3">
            <label className={AUTH_LABEL_CLASS} htmlFor="login-password">
              Password
            </label>
            <button
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="rounded-sm text-xs font-medium text-[#142B4A] underline decoration-[#E84D5B] underline-offset-4 hover:text-[#B93645] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-slate-200"
              onClick={() => setShowPassword((shown) => !shown)}
              type="button"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          <input
            aria-describedby={
              errors.password ? "login-password-error" : undefined
            }
            aria-invalid={Boolean(errors.password)}
            autoComplete="current-password"
            className={AUTH_FIELD_CLASS}
            id="login-password"
            onChange={(event) => updateValue("password", event.target.value)}
            required
            type={showPassword ? "text" : "password"}
            value={values.password}
          />
          {errors.password ? (
            <p className={AUTH_ERROR_CLASS} id="login-password-error">
              {errors.password}
            </p>
          ) : null}
        </div>
      </fieldset>

      <button
        className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[#142B4A] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1d3d65] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70 dark:focus-visible:ring-offset-slate-950 lg:min-h-10"
        disabled={isBusy}
        type="submit"
      >
        {isSubmitting ? "Signing in…" : "Sign in"}
      </button>

      <AuthOrDivider />

      <GoogleAuthButton
        disabled={isBusy}
        isPending={isGoogleSubmitting}
        onClick={() => void handleGoogleSignIn()}
      />

      <p className="text-center text-sm leading-5 text-slate-600 dark:text-slate-300">
        New to Blood Circle?{" "}
        <Link
          className="font-semibold text-[#142B4A] underline decoration-[#E84D5B] underline-offset-4 hover:text-[#B93645] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-white"
          href="/register"
        >
          Create an account
        </Link>
      </p>
    </form>
  );
}
