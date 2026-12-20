import assert from "node:assert/strict";
import test from "node:test";

import { validateDonorSearchQuery } from "../../../src/modules/users/validations/donor-search.validation.js";
import { AppError } from "../../../src/shared/errors/app-error.js";
import { ERROR_CODES } from "../../../src/shared/errors/error-codes.js";

const validate = (query) => {
  const res = { locals: {} };
  let error;

  validateDonorSearchQuery({ query }, res, (nextError) => {
    error = nextError;
  });

  return { res, error };
};

test("requires a meaningful criterion and applies established pagination defaults", () => {
  const empty = validate({});
  assert.ok(empty.error instanceof AppError);
  assert.equal(empty.error.code, ERROR_CODES.VALIDATION_ERROR);

  const valid = validate({ bloodGroup: "O+", page: "2", limit: "25" });
  assert.equal(valid.error, undefined);
  assert.deepEqual(valid.res.locals.donorSearchQuery, {
    bloodGroup: "O+",
    page: 2,
    limit: 25,
  });

  const defaults = validate({ district: "Dhaka" });
  assert.deepEqual(defaults.res.locals.donorSearchQuery, {
    district: "Dhaka",
    page: 1,
    limit: 10,
  });

  const hierarchical = validate({
    divisionCode: "BD30",
    district: "dhaka",
    upazila: "dhamrai",
  });
  assert.equal(hierarchical.error, undefined);
  assert.deepEqual(hierarchical.res.locals.donorSearchQuery, {
    district: "Dhaka",
    upazila: "Dhamrai",
    page: 1,
    limit: 10,
  });
});

test("rejects invalid search criteria, pagination, and unknown parameters", () => {
  for (const query of [
    { bloodGroup: "X+" },
    { district: " " },
    { upazila: " Dhamrai" },
    { district: "D".repeat(101) },
    { page: "0", bloodGroup: "O+" },
    { page: "100001", bloodGroup: "O+" },
    { limit: "51", district: "Dhaka" },
    { bloodGroup: "A+", unexpected: "value" },
    { district: "not-a-district" },
    { district: "Dhaka", upazila: "Gazipur Sadar" },
    { divisionCode: "BD10", district: "Dhaka" },
    { divisionCode: "BD30", upazila: "Dhamrai" },
    { divisionCode: "BD30" },
  ]) {
    const { error } = validate(query);
    assert.ok(error instanceof AppError);
    assert.equal(error.code, ERROR_CODES.VALIDATION_ERROR);
  }
});
