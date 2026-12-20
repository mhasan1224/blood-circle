import { z } from "zod";

import { BLOOD_GROUPS } from "@/features/users/user-profile-types";
import type {
  DonationRequestFieldErrors,
  DonationRequestFields,
  DonationRequestFormValues,
} from "./donation-request-types";

const textField = (min: number, max: number) =>
  z
    .string()
    .min(min)
    .max(max)
    .refine((value) => value === value.trim());

export const getBangladeshDateOnly = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map(({ type, value }) => [type, value]),
  );

  return `${values.year}-${values.month}-${values.day}`;
};

const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return (
      Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  })
  .refine((value) => value >= getBangladeshDateOnly());

const donationRequestSchema = z.object({
  recipientName: textField(2, 100),
  recipientDistrict: textField(1, 100),
  recipientUpazila: textField(1, 100),
  hospitalName: textField(2, 160),
  fullAddress: textField(5, 300),
  bloodGroup: z.enum(BLOOD_GROUPS),
  donationDate: dateOnlySchema,
  donationTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  requestMessage: textField(10, 1000),
});

const isDonationRequestField = (
  value: string,
): value is keyof DonationRequestFormValues =>
  [
    "recipientName",
    "recipientDistrict",
    "recipientUpazila",
    "hospitalName",
    "fullAddress",
    "bloodGroup",
    "donationDate",
    "donationTime",
    "requestMessage",
  ].some((field) => field === value);

export type DonationRequestValidation =
  | { success: true; data: DonationRequestFields }
  | { success: false; errors: DonationRequestFieldErrors };

export const validateDonationRequest = (
  values: DonationRequestFormValues,
): DonationRequestValidation => {
  const result = donationRequestSchema.safeParse(values);

  if (result.success) {
    return { success: true, data: result.data };
  }

  const errors: DonationRequestFieldErrors = {};

  for (const issue of result.error.issues) {
    const field = issue.path[0];

    if (
      typeof field === "string" &&
      isDonationRequestField(field) &&
      errors[field] === undefined
    ) {
      errors[field] =
        issue.code === "too_small"
          ? "This field is required or too short."
          : issue.code === "too_big"
            ? "This field is too long."
            : "Enter a valid value.";
    }
  }

  return { success: false, errors };
};
