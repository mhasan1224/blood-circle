import { z } from "zod";

import { AppError } from "../../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../../shared/errors/error-codes.js";
import {
  getDivisionCodeForDistrict,
  validateLocationHierarchy,
} from "../../users/validations/location.validation.js";
import { isTodayOrFutureDonationDate } from "../donation-request-date.js";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const REQUEST_STATUSES = ["pending", "inprogress", "done", "canceled"];

const textField = (min, max) =>
  z
    .string()
    .min(min)
    .max(max)
    .refine((value) => value === value.trim());

const donationDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return (
      Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  })
  .refine(isTodayOrFutureDonationDate);

const donationTimeSchema = z
  .string()
  .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);

const requestFields = {
  recipientName: textField(2, 100),
  recipientDistrict: textField(1, 100),
  recipientUpazila: textField(1, 100),
  hospitalName: textField(2, 160),
  fullAddress: textField(5, 300),
  bloodGroup: z.enum(BLOOD_GROUPS),
  donationDate: donationDateSchema,
  donationTime: donationTimeSchema,
  requestMessage: textField(10, 1000),
};

const createRequestSchema = z.object(requestFields).strict();
const updateRequestSchema = z
  .object(
    Object.fromEntries(
      Object.entries(requestFields).map(([field, schema]) => [
        field,
        schema.optional(),
      ]),
    ),
  )
  .strict()
  .refine((updates) =>
    Object.values(updates).some((value) => value !== undefined),
  );

const listQuerySchema = z
  .object({
    status: z.enum(REQUEST_STATUSES).optional(),
    bloodGroup: z.enum(BLOOD_GROUPS).optional(),
    page: z.coerce.number().int().min(1).max(100_000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();

const publicListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(100_000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();

const updateStatusSchema = z
  .object({
    status: z.enum(REQUEST_STATUSES),
  })
  .strict();

const requestIdSchema = z.string().regex(/^[\da-f]{24}$/i);

const invalidInput = () =>
  new AppError({
    message: "Donation request input is invalid.",
    statusCode: 400,
    code: ERROR_CODES.VALIDATION_ERROR,
  });

const normalizeCanonicalLocation = (district, upazila) => {
  const divisionCode = getDivisionCodeForDistrict(district);
  if (!divisionCode) {
    return null;
  }

  const location = validateLocationHierarchy({
    divisionCode,
    district,
    upazila,
  });

  if (!location.success) {
    return null;
  }

  return {
    recipientDistrict: location.data.district,
    recipientUpazila: location.data.upazila,
  };
};

const validate = (schema, input, localName) => (req, res, next) => {
  const result = schema.safeParse(input(req));

  if (!result.success) {
    return next(invalidInput());
  }

  res.locals[localName] = result.data;
  return next();
};

export const validateCreateDonationRequest = (req, res, next) => {
  const result = createRequestSchema.safeParse(req.body);

  if (!result.success) {
    return next(invalidInput());
  }

  const location = normalizeCanonicalLocation(
    result.data.recipientDistrict,
    result.data.recipientUpazila,
  );

  if (!location) {
    return next(invalidInput());
  }

  res.locals.donationRequestInput = {
    ...result.data,
    ...location,
  };
  return next();
};

export const validateUpdateDonationRequest = (req, res, next) => {
  const result = updateRequestSchema.safeParse(req.body);

  if (!result.success) {
    return next(invalidInput());
  }

  const hasDistrict = result.data.recipientDistrict !== undefined;
  const hasUpazila = result.data.recipientUpazila !== undefined;

  if (hasDistrict !== hasUpazila) {
    return next(invalidInput());
  }

  if (hasDistrict && hasUpazila) {
    const location = normalizeCanonicalLocation(
      result.data.recipientDistrict,
      result.data.recipientUpazila,
    );

    if (!location) {
      return next(invalidInput());
    }

    res.locals.donationRequestInput = {
      ...result.data,
      ...location,
    };
    return next();
  }

  res.locals.donationRequestInput = result.data;
  return next();
};

export const validateDonationRequestListQuery = validate(
  listQuerySchema,
  (req) => req.query,
  "donationRequestQuery",
);

export const validatePublicDonationRequestListQuery = validate(
  publicListQuerySchema,
  (req) => req.query,
  "donationRequestQuery",
);

export const validateDonationRequestStatus = validate(
  updateStatusSchema,
  (req) => req.body,
  "donationRequestStatus",
);

export const validateDonationRequestId = (req, res, next) => {
  const result = requestIdSchema.safeParse(req.params.id);

  if (!result.success) {
    return next(invalidInput());
  }

  res.locals.donationRequestId = result.data;
  return next();
};
