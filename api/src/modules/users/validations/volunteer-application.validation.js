import { z } from "zod";

import { AppError } from "../../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../../shared/errors/error-codes.js";

const applicationIdSchema = z.string().regex(/^[\da-f]{24}$/i);

const adminApplicationListQuerySchema = z
  .object({
    status: z
      .enum(["pending", "approved", "rejected", "all"])
      .default("pending"),
    page: z.coerce.number().int().min(1).max(100_000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();

const applicationReviewSchema = z
  .object({
    decision: z.enum(["approve", "reject"]),
  })
  .strict();

const emptyApplicationBodySchema = z.object({}).strict();

const invalidInput = () =>
  new AppError({
    message: "Volunteer application input is invalid.",
    statusCode: 400,
    code: ERROR_CODES.VALIDATION_ERROR,
  });

export const validateVolunteerApplicationBody = (req, res, next) => {
  const result = emptyApplicationBodySchema.safeParse(req.body ?? {});

  if (!result.success) {
    return next(invalidInput());
  }

  return next();
};

export const validateAdminVolunteerApplicationListQuery = (req, res, next) => {
  const result = adminApplicationListQuerySchema.safeParse(req.query);

  if (!result.success) {
    return next(invalidInput());
  }

  res.locals.volunteerApplicationFilters = result.data;
  return next();
};

export const validateVolunteerApplicationId = (req, res, next) => {
  const result = applicationIdSchema.safeParse(req.params.id);

  if (!result.success) {
    return next(invalidInput());
  }

  res.locals.volunteerApplicationTargetId = result.data;
  return next();
};

export const validateVolunteerApplicationReview = (req, res, next) => {
  const result = applicationReviewSchema.safeParse(req.body);

  if (!result.success) {
    return next(invalidInput());
  }

  res.locals.volunteerApplicationReview = result.data;
  return next();
};
