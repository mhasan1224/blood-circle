import assert from "node:assert/strict";
import test from "node:test";

import {
  validateAdminVolunteerApplicationListQuery,
  validateVolunteerApplicationBody,
  validateVolunteerApplicationId,
  validateVolunteerApplicationReview,
} from "../../../src/modules/users/validations/volunteer-application.validation.js";
import { AppError } from "../../../src/shared/errors/app-error.js";
import { ERROR_CODES } from "../../../src/shared/errors/error-codes.js";

const runMiddleware = (middleware, req) => {
  const res = { locals: {} };
  let nextError;
  let nextCalled = false;

  middleware(req, res, (error) => {
    nextCalled = true;
    nextError = error;
  });

  return { res, nextCalled, nextError };
};

const assertValidationError = (nextError) => {
  assert.ok(nextError instanceof AppError);
  assert.equal(nextError.statusCode, 400);
  assert.equal(nextError.code, ERROR_CODES.VALIDATION_ERROR);
  assert.equal(nextError.message, "Volunteer application input is invalid.");
  return true;
};

test("application submission accepts an empty or missing body only", () => {
  for (const body of [undefined, {}, null]) {
    const result = runMiddleware(validateVolunteerApplicationBody, {
      body,
    });
    assert.equal(result.nextCalled, true);
    assert.equal(result.nextError, undefined);
  }

  for (const body of [
    { role: "volunteer" },
    { bloodGroup: "O+" },
    { status: "approved" },
    [],
    "text",
  ]) {
    const result = runMiddleware(validateVolunteerApplicationBody, { body });
    assertValidationError(result.nextError);
  }
});

test("admin list query defaults to pending applications and applies pagination", () => {
  const result = runMiddleware(validateAdminVolunteerApplicationListQuery, {
    query: {},
  });

  assert.equal(result.nextError, undefined);
  assert.deepEqual(result.res.locals.volunteerApplicationFilters, {
    status: "pending",
    page: 1,
    limit: 10,
  });
});

test("admin list query accepts status filters and coerced pagination", () => {
  for (const status of ["pending", "approved", "rejected", "all"]) {
    const result = runMiddleware(validateAdminVolunteerApplicationListQuery, {
      query: { status, page: "3", limit: "50" },
    });

    assert.equal(result.nextError, undefined);
    assert.deepEqual(result.res.locals.volunteerApplicationFilters, {
      status,
      page: 3,
      limit: 50,
    });
  }
});

test("admin list query rejects invalid filters, bounds, and unknown fields", () => {
  for (const query of [
    { status: "not_applied" },
    { status: "" },
    { page: "0" },
    { page: "abc" },
    { page: "100001" },
    { limit: "0" },
    { limit: "51" },
    { extra: "value" },
  ]) {
    const result = runMiddleware(validateAdminVolunteerApplicationListQuery, {
      query,
    });
    assertValidationError(result.nextError);
  }
});

test("application id validation accepts 24-hex profile ids case-insensitively", () => {
  for (const id of [
    "0123456789abcdef01234567",
    "ABCDEF0123456789ABCDEF01",
  ]) {
    const result = runMiddleware(validateVolunteerApplicationId, {
      params: { id },
    });

    assert.equal(result.nextError, undefined);
    assert.equal(result.res.locals.volunteerApplicationTargetId, id);
  }

  for (const id of [
    undefined,
    "",
    "123",
    "0123456789abcdef0123456g",
    "0123456789abcdef012345678",
  ]) {
    const result = runMiddleware(validateVolunteerApplicationId, {
      params: { id },
    });
    assertValidationError(result.nextError);
  }
});

test("review validation accepts approve or reject decisions only", () => {
  for (const decision of ["approve", "reject"]) {
    const result = runMiddleware(validateVolunteerApplicationReview, {
      body: { decision },
    });

    assert.equal(result.nextError, undefined);
    assert.deepEqual(result.res.locals.volunteerApplicationReview, {
      decision,
    });
  }

  for (const body of [
    undefined,
    {},
    { decision: "approved" },
    { decision: "pending" },
    { decision: "approve", extra: true },
    { role: "volunteer" },
  ]) {
    const result = runMiddleware(validateVolunteerApplicationReview, { body });
    assertValidationError(result.nextError);
  }
});
