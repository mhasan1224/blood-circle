import assert from "node:assert/strict";
import test from "node:test";

import {
  validateAdminUserId,
  validateAdminUserListQuery,
  validateUserRolePromotion,
  validateUserStatusUpdate,
} from "../../../src/modules/users/validations/admin-user.validation.js";
import { AppError } from "../../../src/shared/errors/app-error.js";
import { ERROR_CODES } from "../../../src/shared/errors/error-codes.js";

const validate = (middleware, request) => {
  const res = { locals: {} };
  let error;

  middleware(request, res, (nextError) => {
    error = nextError;
  });

  return { res, error };
};

test("applies safe defaults and accepts supported user-list filters", () => {
  const { res, error } = validate(validateAdminUserListQuery, {
    query: { status: "blocked", role: "volunteer", page: "2", limit: "25" },
  });

  assert.equal(error, undefined);
  assert.deepEqual(res.locals.adminUserFilters, {
    status: "blocked",
    role: "volunteer",
    page: 2,
    limit: 25,
  });

  const defaults = validate(validateAdminUserListQuery, { query: {} });
  assert.deepEqual(defaults.res.locals.adminUserFilters, {
    page: 1,
    limit: 10,
  });
});

test("rejects invalid filters, pagination, and unknown query parameters", () => {
  for (const query of [
    { status: "pending" },
    { role: "owner" },
    { page: "0" },
    { page: "1.5" },
    { limit: "51" },
    { page: "1", unexpected: "value" },
  ]) {
    const { error } = validate(validateAdminUserListQuery, { query });

    assert.ok(error instanceof AppError);
    assert.equal(error.code, ERROR_CODES.VALIDATION_ERROR);
  }
});

test("validates Mongo profile IDs", () => {
  const valid = validate(validateAdminUserId, {
    params: { id: "0123456789abcdef01234567" },
  });
  assert.equal(valid.error, undefined);
  assert.equal(valid.res.locals.adminUserId, "0123456789abcdef01234567");

  for (const id of ["not-an-id", "0123456789abcdef", ""]) {
    const { error } = validate(validateAdminUserId, { params: { id } });
    assert.ok(error instanceof AppError);
  }
});

test("accepts only active or blocked status update bodies", () => {
  for (const status of ["active", "blocked"]) {
    const { res, error } = validate(validateUserStatusUpdate, {
      body: { status },
    });

    assert.equal(error, undefined);
    assert.deepEqual(res.locals.userStatusUpdate, { status });
  }

  for (const body of [
    { status: "deleted" },
    { status: "blocked", role: "admin" },
    { status: "active", authUserId: "attacker" },
    undefined,
  ]) {
    assert.ok(
      validate(validateUserStatusUpdate, { body }).error instanceof AppError,
    );
  }
});

test("accepts only volunteer or admin promotions and rejects protected fields", () => {
  for (const role of ["volunteer", "admin"]) {
    const { res, error } = validate(validateUserRolePromotion, {
      body: { role },
    });

    assert.equal(error, undefined);
    assert.deepEqual(res.locals.userRolePromotion, { role });
  }

  for (const body of [
    { role: "donor" },
    { role: "owner" },
    { role: "admin", status: "active" },
    { role: "volunteer", authUserId: "attacker" },
    undefined,
  ]) {
    assert.ok(
      validate(validateUserRolePromotion, { body }).error instanceof AppError,
    );
  }
});
