import { z } from "zod";

import { AppError } from "../../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../../shared/errors/error-codes.js";
import { validateLocationHierarchy } from "./location.validation.js";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const searchText = z
  .string()
  .min(1)
  .max(100)
  .refine((value) => value === value.trim());

const donorSearchQuerySchema = z
  .object({
    bloodGroup: z.enum(BLOOD_GROUPS).optional(),
    divisionCode: searchText.optional(),
    district: searchText.optional(),
    upazila: searchText.optional(),
    page: z.coerce.number().int().min(1).max(100_000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict()
  .superRefine(({ bloodGroup, divisionCode, district, upazila }, context) => {
    if (!bloodGroup && !district && !upazila) {
      context.addIssue({ code: "custom", message: "A search filter is required." });
    }

    if (divisionCode && !district && !upazila) {
      context.addIssue({
        code: "custom",
        path: ["divisionCode"],
        message: "Division must accompany a district or upazila filter.",
      });
    }

    if (divisionCode && upazila && !district) {
      context.addIssue({
        code: "custom",
        path: ["district"],
        message: "Choose a district when filtering by upazila.",
      });
    }

    if (district || upazila || divisionCode) {
      const location = validateLocationHierarchy({
        divisionCode,
        district,
        upazila,
      });

      if (!location.success) {
        for (const [field, message] of Object.entries(location.errors)) {
          context.addIssue({
            code: "custom",
            path: [field],
            message,
          });
        }
      }
    }
  });

const invalidInput = () =>
  new AppError({
    message: "Donor search input is invalid.",
    statusCode: 400,
    code: ERROR_CODES.VALIDATION_ERROR,
  });

export const validateDonorSearchQuery = (req, res, next) => {
  const result = donorSearchQuerySchema.safeParse(req.query);

  if (!result.success) {
    return next(invalidInput());
  }

  const query = { ...result.data };
  delete query.divisionCode;
  const location = validateLocationHierarchy(result.data);

  if (!location.success) {
    return next(invalidInput());
  }

  if (query.district !== undefined) {
    query.district = location.data.district;
  }
  if (query.upazila !== undefined) {
    query.upazila = location.data.upazila;
  }

  res.locals.donorSearchQuery = query;
  return next();
};
