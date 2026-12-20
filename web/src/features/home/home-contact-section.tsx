"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

const FIELD_CLASS =
  "mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 shadow-sm outline-none transition focus-visible:border-[#E84D5B] focus-visible:ring-2 focus-visible:ring-[#E84D5B]/25 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";

const LABEL_CLASS = "text-sm font-medium text-slate-800 dark:text-slate-200";

type ContactValues = {
  name: string;
  email: string;
  message: string;
};

type ContactErrors = Partial<Record<keyof ContactValues, string>>;

const INITIAL_VALUES: ContactValues = {
  name: "",
  email: "",
  message: "",
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validateContact = (values: ContactValues): ContactErrors => {
  const errors: ContactErrors = {};
  const name = values.name.trim();
  const email = values.email.trim();
  const message = values.message.trim();

  if (name.length < 2) {
    errors.name = "Enter your name (at least 2 characters).";
  }

  if (!EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (message.length < 10) {
    errors.message = "Enter a message (at least 10 characters).";
  }

  return errors;
};

export default function HomeContactSection() {
  const [values, setValues] = useState<ContactValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<ContactErrors>({});
  const [isSubmitted, setIsSubmitted] = useState(false);

  const updateField = (field: keyof ContactValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
    setIsSubmitted(false);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationErrors = validateContact(values);

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      toast.error("Please review the highlighted contact fields.");
      return;
    }

    setErrors({});
    setValues(INITIAL_VALUES);
    setIsSubmitted(true);
    toast.success("Thank you. Your inquiry has been noted.");
  };

  return (
    <section
      aria-labelledby="contact-heading"
      className="border-t border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-900/50 sm:py-20"
      id="contact"
    >
      <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B93645] dark:text-rose-300">
            Contact
          </p>
          <h2
            className="mt-3 text-3xl font-semibold tracking-tight text-[#142B4A] dark:text-white sm:text-4xl"
            id="contact-heading"
          >
            Reach out to Blood Circle
          </h2>
          <p className="mt-4 text-base leading-7 text-slate-600 dark:text-slate-300">
            Have a question about blood donation coordination or your donor
            account? Send us a message using the form, or jump directly to the
            tools below for urgent needs.
          </p>

          <div className="mt-7 space-y-4 rounded-2xl border border-slate-200 bg-[#F4F7FA] p-6 dark:border-slate-800 dark:bg-slate-950">
            <div>
              <h3 className="text-sm font-semibold text-[#142B4A] dark:text-white">
                Urgent blood coordination
              </h3>
              <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
                Browse active pending requests or search registered donors by
                blood group and location.
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                <Link
                  className="text-sm font-semibold text-[#B93645] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-rose-300"
                  href="/donation-requests"
                >
                  Browse requests
                </Link>
                <Link
                  className="text-sm font-semibold text-[#142B4A] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:text-white"
                  href="/search-donors"
                >
                  Search donors
                </Link>
              </div>
            </div>
            <p className="border-t border-slate-200 pt-4 text-xs leading-5 text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Direct phone, email, and office address channels are not yet
              configured for this deployment.
            </p>
          </div>
        </div>

        <form
          className="space-y-5 rounded-2xl border border-slate-200 bg-[#F4F7FA] p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950 sm:p-8"
          noValidate
          onSubmit={handleSubmit}
        >
          <div>
            <label className={LABEL_CLASS} htmlFor="contact-name">
              Your name
            </label>
            <input
              aria-describedby={errors.name ? "contact-name-error" : undefined}
              aria-invalid={Boolean(errors.name)}
              autoComplete="name"
              className={FIELD_CLASS}
              id="contact-name"
              onChange={(event) => updateField("name", event.target.value)}
              placeholder="Samira Hasan"
              required
              value={values.name}
            />
            {errors.name ? (
              <p
                className="mt-1.5 text-xs text-rose-700 dark:text-rose-300"
                id="contact-name-error"
              >
                {errors.name}
              </p>
            ) : null}
          </div>

          <div>
            <label className={LABEL_CLASS} htmlFor="contact-email">
              Email address
            </label>
            <input
              aria-describedby={
                errors.email ? "contact-email-error" : undefined
              }
              aria-invalid={Boolean(errors.email)}
              autoComplete="email"
              className={FIELD_CLASS}
              id="contact-email"
              onChange={(event) => updateField("email", event.target.value)}
              placeholder="you@example.com"
              required
              type="email"
              value={values.email}
            />
            {errors.email ? (
              <p
                className="mt-1.5 text-xs text-rose-700 dark:text-rose-300"
                id="contact-email-error"
              >
                {errors.email}
              </p>
            ) : null}
          </div>

          <div>
            <label className={LABEL_CLASS} htmlFor="contact-message">
              Message
            </label>
            <textarea
              aria-describedby={
                errors.message ? "contact-message-error" : undefined
              }
              aria-invalid={Boolean(errors.message)}
              className={`${FIELD_CLASS} min-h-28 py-3`}
              id="contact-message"
              onChange={(event) => updateField("message", event.target.value)}
              placeholder="How can we help?"
              required
              value={values.message}
            />
            {errors.message ? (
              <p
                className="mt-1.5 text-xs text-rose-700 dark:text-rose-300"
                id="contact-message-error"
              >
                {errors.message}
              </p>
            ) : null}
          </div>

          {isSubmitted ? (
            <p
              className="text-sm font-medium text-emerald-700 dark:text-emerald-300"
              role="status"
            >
              Message noted. Thank you for contacting Blood Circle.
            </p>
          ) : null}

          <button
            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[#E84D5B] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#d33e4c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
            type="submit"
          >
            Send message
          </button>
        </form>
      </div>
    </section>
  );
}
