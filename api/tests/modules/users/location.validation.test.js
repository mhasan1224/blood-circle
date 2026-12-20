import assert from "node:assert/strict";
import test from "node:test";

import {
  getDivisionCodeForDistrict,
  validateLocationHierarchy,
} from "../../../src/modules/users/validations/location.validation.js";

test("validates a district and upazila within the selected division", () => {
  const result = validateLocationHierarchy({
    divisionCode: "BD30",
    district: "Dhaka",
    upazila: "Dhamrai",
  });

  assert.deepEqual(result, {
    success: true,
    data: {
      divisionCode: "BD30",
      district: "Dhaka",
      upazila: "Dhamrai",
    },
  });
});

test("accepts a division name and normalizes case to canonical names", () => {
  const result = validateLocationHierarchy({
    divisionCode: "dhaka",
    district: "dhaka",
    upazila: "dhamrai",
  });

  assert.equal(result.success, true);
  assert.deepEqual(result.data, {
    divisionCode: "BD30",
    district: "Dhaka",
    upazila: "Dhamrai",
  });
});

test("rejects unknown divisions, districts, and upazilas", () => {
  assert.equal(
    validateLocationHierarchy({
      divisionCode: "not-a-division",
      district: "Dhaka",
      upazila: "Dhamrai",
    }).success,
    false,
  );
  assert.equal(
    validateLocationHierarchy({
      divisionCode: "BD30",
      district: "Not a district",
      upazila: "Dhamrai",
    }).success,
    false,
  );
  assert.equal(
    validateLocationHierarchy({
      divisionCode: "BD30",
      district: "Dhaka",
      upazila: "Not an upazila",
    }).success,
    false,
  );
});

test("rejects a district outside the selected division", () => {
  const result = validateLocationHierarchy({
    divisionCode: "BD10",
    district: "Dhaka",
    upazila: "Dhamrai",
  });

  assert.equal(result.success, false);
  if (!result.success) {
    assert.ok(result.errors.district);
  }
});

test("rejects an upazila outside the selected district", () => {
  const result = validateLocationHierarchy({
    divisionCode: "BD30",
    district: "Dhaka",
    upazila: "Gazipur Sadar",
  });

  assert.equal(result.success, false);
  if (!result.success) {
    assert.equal(
      result.errors.upazila,
      "Upazila does not belong to the selected district.",
    );
  }
});

test("resolves a district to its source division code", () => {
  assert.equal(getDivisionCodeForDistrict("Gazipur"), "BD30");
  assert.equal(getDivisionCodeForDistrict("unknown"), undefined);
});
