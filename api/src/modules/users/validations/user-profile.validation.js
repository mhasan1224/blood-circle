import { z } from "zod";

import { AppError } from "../../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../../shared/errors/error-codes.js";
import {
  getDivisionCodeForDistrict,
  validateLocationHierarchy,
} from "./location.validation.js";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const trimmedNameSchema = z
  .string()
  .min(2)
  .max(100)
  .refine((value) => value === value.trim());

const locationValueSchema = z
  .string()
  .min(1)
  .max(100)
  .refine((value) => value === value.trim());

const profileUpdateSchema = z
  .object({
    name: trimmedNameSchema.optional(),
    bloodGroup: z.enum(BLOOD_GROUPS).optional(),
    divisionCode: z.string().min(1).max(100).optional(),
    district: locationValueSchema.optional(),
    upazila: locationValueSchema.optional(),
  })
  .strict()
  .refine((updates) =>
    Object.entries(updates).some(
      ([field, value]) => field !== "divisionCode" && value !== undefined,
    ),
  );

const invalidInput = () =>
  new AppError({
    message: "Profile update is invalid.",
    statusCode: 400,
    code: ERROR_CODES.VALIDATION_ERROR,
  });

export const validateProfileUpdate = (req, res, next) => {
  const result = profileUpdateSchema.safeParse(req.body);

  if (!result.success) {
    return next(invalidInput());
  }

  const updates = { ...result.data };
  const hasLocationUpdate =
    updates.divisionCode !== undefined ||
    updates.district !== undefined ||
    updates.upazila !== undefined;

  if (hasLocationUpdate) {
    if (
      updates.divisionCode !== undefined &&
      updates.district === undefined &&
      updates.upazila === undefined
    ) {
      return next(invalidInput());
    }

    const district =
      updates.district ??
      (typeof req.user?.district === "string" ? req.user.district : undefined);
    const upazila =
      updates.upazila ??
      (typeof req.user?.upazila === "string" ? req.user.upazila : undefined);
    const divisionCode =
      updates.divisionCode ??
      (district ? getDivisionCodeForDistrict(district) : undefined);

    if (updates.upazila !== undefined && !district) {
      return next(invalidInput());
    }

    const location = validateLocationHierarchy({
      divisionCode,
      district,
      upazila,
    });

    if (!location.success) {
      return next(invalidInput());
    }

    if (updates.district !== undefined) {
      updates.district = location.data.district;
    }
    if (updates.upazila !== undefined) {
      updates.upazila = location.data.upazila;
    }
    delete updates.divisionCode;
  }

  res.locals.profileUpdate = updates;
  return next();
};
