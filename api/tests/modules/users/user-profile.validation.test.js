import assert from "node:assert/strict";
import test from "node:test";

import { AppError } from "../../../src/shared/errors/app-error.js";
import { ERROR_CODES } from "../../../src/shared/errors/error-codes.js";
import { validateProfileUpdate } from "../../../src/modules/users/validations/user-profile.validation.js";

const validate = (body, user = undefined) => {
  const res = { locals: {} };
  let error;

  validateProfileUpdate({ body, user }, res, (nextError) => {
    error = nextError;
  });

  return { res, error };
};

test("accepts only validated editable profile fields", () => {
  const body = {
    name: "Updated Donor",
    bloodGroup: "A+",
    divisionCode: "BD30",
    district: "Dhaka",
    upazila: "Dhamrai",
  };
  const { res, error } = validate(body);

  assert.equal(error, undefined);
  assert.deepEqual(res.locals.profileUpdate, {
    name: "Updated Donor",
    bloodGroup: "A+",
    district: "Dhaka",
    upazila: "Dhamrai",
  });
});

test("rejects email, identity, role, status, avatar, and unknown fields", () => {
  for (const field of [
    "email",
    "authUserId",
    "role",
    "status",
    "avatar",
    "unexpected",
  ]) {
    const { error } = validate({ [field]: "modified" });

    assert.ok(error instanceof AppError, field);
    assert.equal(error.code, ERROR_CODES.VALIDATION_ERROR);
  }
});

test("rejects an empty update", () => {
  const { error } = validate({});

  assert.ok(error instanceof AppError);
  assert.equal(error.statusCode, 400);
});

test("rejects invalid names and blood groups", () => {
  for (const name of ["A", "A".repeat(101), " Updated", "Updated "]) {
    assert.ok(validate({ name }).error instanceof AppError);
  }

  assert.ok(validate({ bloodGroup: "X+" }).error instanceof AppError);
});

test("rejects empty or padded district and upazila values", () => {
  for (const [field, value] of [
    ["district", ""],
    ["district", " Dhaka"],
    ["district", "Dhaka "],
    ["upazila", ""],
    ["upazila", " Dhamrai"],
    ["upazila", "Dhamrai "],
  ]) {
    assert.ok(validate({ [field]: value }).error instanceof AppError);
  }
});

test("validates partial location updates against the authenticated profile", () => {
  const { res, error } = validate(
    { upazila: "savar" },
    { district: "Dhaka", upazila: "Dhamrai" },
  );

  assert.equal(error, undefined);
  assert.deepEqual(res.locals.profileUpdate, { upazila: "Savar" });

  const mismatch = validate(
    { upazila: "Gazipur Sadar" },
    { district: "Dhaka", upazila: "Dhamrai" },
  );
  assert.ok(mismatch.error instanceof AppError);
  assert.equal(mismatch.error.code, ERROR_CODES.VALIDATION_ERROR);
});

test("rejects non-object PATCH bodies", () => {
  for (const body of [undefined, null, [], "name"]) {
    assert.ok(validate(body).error instanceof AppError);
  }
});
