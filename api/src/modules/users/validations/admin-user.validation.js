import { z } from "zod";

import { AppError } from "../../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../../shared/errors/error-codes.js";

const userIdSchema = z.string().regex(/^[\da-f]{24}$/i);

const adminUserListQuerySchema = z
  .object({
    status: z.enum(["active", "blocked"]).optional(),
    role: z.enum(["donor", "volunteer", "admin"]).optional(),
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();

const userStatusUpdateSchema = z
  .object({
    status: z.enum(["active", "blocked"]),
  })
  .strict();

const userRolePromotionSchema = z
  .object({
    role: z.enum(["volunteer", "admin"]),
  })
  .strict();

const invalidInput = () =>
  new AppError({
    message: "User management input is invalid.",
    statusCode: 400,
    code: ERROR_CODES.VALIDATION_ERROR,
  });

export const validateAdminUserListQuery = (req, res, next) => {
  const result = adminUserListQuerySchema.safeParse(req.query);

  if (!result.success) {
    return next(invalidInput());
  }

  res.locals.adminUserFilters = result.data;
  return next();
};

export const validateAdminUserId = (req, res, next) => {
  const result = userIdSchema.safeParse(req.params.id);

  if (!result.success) {
    return next(invalidInput());
  }

  res.locals.adminUserId = result.data;
  return next();
};

export const validateUserStatusUpdate = (req, res, next) => {
  const result = userStatusUpdateSchema.safeParse(req.body);

  if (!result.success) {
    return next(invalidInput());
  }

  res.locals.userStatusUpdate = result.data;
  return next();
};

export const validateUserRolePromotion = (req, res, next) => {
  const result = userRolePromotionSchema.safeParse(req.body);

  if (!result.success) {
    return next(invalidInput());
  }

  res.locals.userRolePromotion = result.data;
  return next();
};
