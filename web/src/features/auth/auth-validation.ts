import { z } from "zod";
import { BLOOD_GROUPS } from "@/features/users/user-profile-types";
import { validateLocationSelection } from "@/features/location/location-data";

export const REGISTRATION_BLOOD_GROUPS = BLOOD_GROUPS;
export const REGISTRATION_ROLES = ["donor", "volunteer"] as const;

export type RegistrationRole = (typeof REGISTRATION_ROLES)[number];

export type RegistrationValues = {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  bloodGroup: string;
  divisionCode: string;
  district: string;
  upazila: string;
  registrationRole: RegistrationRole;
};

export type LoginValues = {
  email: string;
  password: string;
};

export type RegistrationField = keyof RegistrationValues;
export type LoginField = keyof LoginValues;
export type RegistrationErrors = Partial<Record<RegistrationField, string>>;
export type LoginErrors = Partial<Record<LoginField, string>>;

const registrationSchema = z
  .object({
    name: z
      .string()
      .refine((value) => value.length > 0, {
        message: "Full name is required.",
      })
      .min(2, "Name must be at least 2 characters.")
      .max(100, "Name must be no more than 100 characters.")
      .refine((value) => value === value.trim(), {
        message: "Name cannot start or end with whitespace.",
      }),
    email: z
      .string()
      .min(1, "Email is required.")
      .email("Enter a valid email address.")
      .max(254, "Email must be no more than 254 characters.")
      .refine((value) => value === value.trim(), {
        message: "Enter a valid email address.",
      }),
    password: z
      .string()
      .min(1, "Password is required.")
      .min(8, "Password must be at least 8 characters.")
      .max(128, "Password must be no more than 128 characters."),
    confirmPassword: z
      .string()
      .min(1, "Confirm password is required."),
    bloodGroup: z.enum(REGISTRATION_BLOOD_GROUPS, {
      error: "Select a supported blood group.",
    }),
    divisionCode: z.string().min(1, "Division is required."),
    district: z
      .string()
      .min(1, "District is required.")
      .refine((value) => value === value.trim(), {
        message: "District cannot start or end with whitespace.",
      }),
    upazila: z
      .string()
      .min(1, "Upazila is required.")
      .refine((value) => value === value.trim(), {
        message: "Upazila cannot start or end with whitespace.",
      }),
    registrationRole: z.enum(REGISTRATION_ROLES, {
      error: "Choose a valid registration role.",
    }),
  })
  .strict()
  .superRefine((values, context) => {
    if (values.password !== values.confirmPassword) {
      context.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "Passwords do not match.",
      });
    }
  });

const loginSchema = z.object({
  email: z
    .string()
    .min(1, "Email is required.")
    .email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

const isRegistrationField = (field: unknown): field is RegistrationField =>
  field === "name" ||
  field === "email" ||
  field === "password" ||
  field === "confirmPassword" ||
  field === "bloodGroup" ||
  field === "divisionCode" ||
  field === "district" ||
  field === "upazila" ||
  field === "registrationRole";

const isLoginField = (field: unknown): field is LoginField =>
  field === "email" || field === "password";

export const validateRegistration = (
  values: RegistrationValues,
): RegistrationErrors => {
  const result = registrationSchema.safeParse(values);
  const errors: RegistrationErrors = {};

  if (!result.success) {
    for (const issue of result.error.issues) {
      const field = issue.path[0];
      if (isRegistrationField(field) && !errors[field]) {
        errors[field] = issue.message;
      }
    }
  }

  const location = validateLocationSelection(values);
  if (!location.success) {
    for (const field of ["divisionCode", "district", "upazila"] as const) {
      const message = location.errors[field];
      if (message && !errors[field]) {
        errors[field] = message;
      }
    }
  }

  return errors;
};

export const validateLogin = (values: LoginValues): LoginErrors => {
  const result = loginSchema.safeParse(values);
  if (result.success) {
    return {};
  }

  const errors: LoginErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (isLoginField(field) && !errors[field]) {
      errors[field] = issue.message;
    }
  }

  return errors;
};
