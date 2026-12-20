import { z } from "zod";

import { AppError } from "../../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../../shared/errors/error-codes.js";
import { env } from "../../../config/env.js";

const invalidInput = () =>
  new AppError({
    message: "Funding input is invalid.",
    statusCode: 400,
    code: ERROR_CODES.VALIDATION_ERROR,
  });

const ALLOWED_RETURN_PATHS = ["/funding", "/dashboard/funding"];

const amountSchema = z
  .strictObject({
    amountMinor: z
      .number()
      .int()
      .safe()
      .min(env.STRIPE_MIN_AMOUNT_MINOR)
      .max(env.STRIPE_MAX_AMOUNT_MINOR),
    returnPath: z.enum(ALLOWED_RETURN_PATHS).optional(),
  });

const paginationSchema = z
  .strictObject({
    page: z.coerce.number().int().min(1).max(100_000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .default({});

const statusSchema = z.strictObject({
  sessionId: z.string().regex(/^cs_(?:test|live)_[A-Za-z0-9]+$/),
});

export const validateCheckoutInput = (req, res, next) => {
  const result = amountSchema.safeParse(req.body);

  if (!result.success) {
    return next(invalidInput());
  }

  res.locals.amountMinor = result.data.amountMinor;
  res.locals.returnPath = result.data.returnPath ?? "/funding";
  return next();
};

const parseQuery = (schema, input) => {
  const result = schema.safeParse(input);

  if (!result.success) {
    throw invalidInput();
  }

  return result.data;
};

export const validateFundingListQuery = (req, res, next) => {
  try {
    res.locals.fundingListQuery = parseQuery(paginationSchema, req.query);
    return next();
  } catch (error) {
    return next(error);
  }
};

export const validateFundingStatusQuery = (req, res, next) => {
  try {
    res.locals.fundingStatusQuery = parseQuery(statusSchema, req.query);
    return next();
  } catch (error) {
    return next(error);
  }
};
