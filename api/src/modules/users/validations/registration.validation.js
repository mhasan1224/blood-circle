import { APIError } from "better-auth/api";
import { z } from "zod";
import { isApprovedAvatarUrl } from "../avatar-url.js";
import { validateLocationHierarchy } from "./location.validation.js";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const locationValueSchema = z
  .string()
  .min(1)
  .max(100)
  .refine((value) => value === value.trim());

const avatarUrlSchema = z
  .union([
    z.string().refine(isApprovedAvatarUrl, {
      message: "Avatar URL must use the approved HTTPS ImgBB host.",
    }),
    z.null(),
  ])
  .optional();

const registrationSchema = z
  .object({
    name: z
      .string()
      .min(2)
      .max(100)
      .refine((value) => value === value.trim()),
    email: z
      .string()
      .email()
      .max(254)
      .refine((value) => value === value.trim()),
    password: z.string().min(8).max(128),
    confirmPassword: z.string(),
    image: avatarUrlSchema,
    bloodGroup: z.enum(BLOOD_GROUPS),
    divisionCode: z.string().min(1).max(100).optional(),
    district: locationValueSchema,
    upazila: locationValueSchema,
    registrationRole: z.enum(["donor", "volunteer"]).default("donor"),
    callbackURL: z.string().optional(),
    rememberMe: z.boolean().optional(),
  })
  .strict()
  .superRefine((registration, context) => {
    if (registration.password !== registration.confirmPassword) {
      context.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "Password confirmation does not match.",
      });
    }

    const location = validateLocationHierarchy(registration);
    if (!location.success) {
      for (const [field, message] of Object.entries(location.errors)) {
        context.addIssue({
          code: "custom",
          path: [field],
          message,
        });
      }
    }
  });

export const getRegistrationProfileFields = (context) => {
  if (!context || context.path !== "/sign-up/email") {
    throw new Error("Registration context is missing or invalid.");
  }

  const result = registrationSchema.safeParse(context.body);

  if (!result.success) {
    throw new Error("Registration context is missing or invalid.");
  }

  const { bloodGroup } = result.data;
  const location = validateLocationHierarchy(result.data);

  if (!location.success) {
    throw new Error("Registration context is missing or invalid.");
  }

  return {
    bloodGroup,
    district: location.data.district,
    upazila: location.data.upazila,
    registrationRole: result.data.registrationRole,
  };
};

export const validateRegistrationRequest = async (context) => {
  if (context.path !== "/sign-up/email") {
    return;
  }

  if (!registrationSchema.safeParse(context.body).success) {
    throw APIError.from("BAD_REQUEST", {
      code: "INVALID_REGISTRATION_INPUT",
      message: "Registration input is invalid.",
    });
  }
};
