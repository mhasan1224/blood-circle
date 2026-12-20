import assert from "node:assert/strict";
import test from "node:test";

import {
  validateCreateDonationRequest,
  validateDonationRequestId,
  validateDonationRequestListQuery,
  validateDonationRequestStatus,
  validatePublicDonationRequestListQuery,
  validateUpdateDonationRequest,
} from "../../../src/modules/donation-requests/validations/donation-request.validation.js";
import { getBangladeshDateOnly } from "../../../src/modules/donation-requests/donation-request-date.js";

const requestInput = {
  recipientName: "Recipient Name",
  recipientDistrict: "Dhaka",
  recipientUpazila: "Dhamrai",
  hospitalName: "City Hospital",
  fullAddress: "12 Example Road, Dhaka",
  bloodGroup: "O+",
  donationDate: getBangladeshDateOnly(),
  donationTime: "10:30",
  requestMessage: "A patient urgently needs a blood donation.",
};

const runMiddleware = (middleware, input, property) => {
  const req = property === "params" ? { params: input } : { [property]: input };
  const res = { locals: {} };
  let error;

  middleware(req, res, (nextError) => {
    error = nextError;
  });

  return { error, locals: res.locals };
};

test("validates a donation request with date-only, 24-hour time, and canonical location values", () => {
  const result = runMiddleware(
    validateCreateDonationRequest,
    {
      ...requestInput,
      recipientDistrict: "dhaka",
      recipientUpazila: "dhamrai",
    },
    "body",
  );

  assert.equal(result.error, undefined);
  assert.deepEqual(result.locals.donationRequestInput, requestInput);
});

test("rejects unknown, non-canonical, and mismatched location fields on creation", () => {
  for (const invalidInput of [
    { ...requestInput, recipientDistrict: "UnknownDistrict" },
    { ...requestInput, recipientUpazila: "Dhanmondi" },
    { ...requestInput, recipientDistrict: "Dhaka", recipientUpazila: "Savarx" },
    { ...requestInput, recipientDistrict: "Gazipur", recipientUpazila: "Dhamrai" },
    { ...requestInput, divisionCode: "BD30" },
  ]) {
    const result = runMiddleware(
      validateCreateDonationRequest,
      invalidInput,
      "body",
    );

    assert.equal(result.error?.code, "VALIDATION_ERROR");
  }
});

test("rejects malformed, unauthorized, and out-of-range creation fields", () => {
  for (const invalidInput of [
    { ...requestInput, donationDate: "2027-02-30" },
    { ...requestInput, donationDate: "1900-01-01" },
    { ...requestInput, donationTime: "25:90" },
    { ...requestInput, requesterId: "untrusted-id" },
    { ...requestInput, status: "done" },
    { ...requestInput, recipientName: "x".repeat(101) },
  ]) {
    const result = runMiddleware(
      validateCreateDonationRequest,
      invalidInput,
      "body",
    );

    assert.equal(result.error?.code, "VALIDATION_ERROR");
  }
});

test("allows only non-empty request content fields and paired canonical locations in updates", () => {
  const valid = runMiddleware(
    validateUpdateDonationRequest,
    { recipientName: "Updated Recipient" },
    "body",
  );
  const validLocation = runMiddleware(
    validateUpdateDonationRequest,
    { recipientDistrict: "gazipur", recipientUpazila: "kaliganj" },
    "body",
  );
  const onlyDistrict = runMiddleware(
    validateUpdateDonationRequest,
    { recipientDistrict: "Dhaka" },
    "body",
  );
  const onlyUpazila = runMiddleware(
    validateUpdateDonationRequest,
    { recipientUpazila: "Dhamrai" },
    "body",
  );
  const mismatchedLocation = runMiddleware(
    validateUpdateDonationRequest,
    { recipientDistrict: "Gazipur", recipientUpazila: "Dhamrai" },
    "body",
  );
  const empty = runMiddleware(validateUpdateDonationRequest, {}, "body");
  const protectedField = runMiddleware(
    validateUpdateDonationRequest,
    { status: "done" },
    "body",
  );

  assert.equal(valid.error, undefined);
  assert.equal(validLocation.error, undefined);
  assert.deepEqual(validLocation.locals.donationRequestInput, {
    recipientDistrict: "Gazipur",
    recipientUpazila: "Kaliganj",
  });
  assert.equal(onlyDistrict.error?.code, "VALIDATION_ERROR");
  assert.equal(onlyUpazila.error?.code, "VALIDATION_ERROR");
  assert.equal(mismatchedLocation.error?.code, "VALIDATION_ERROR");
  assert.equal(empty.error?.code, "VALIDATION_ERROR");
  assert.equal(protectedField.error?.code, "VALIDATION_ERROR");
});

test("validates pagination, filters, status updates, and object identifiers", () => {
  const list = runMiddleware(
    validateDonationRequestListQuery,
    { page: "2", limit: "25", status: "pending", bloodGroup: "A+" },
    "query",
  );
  const publicList = runMiddleware(
    validatePublicDonationRequestListQuery,
    { page: "1", limit: "10" },
    "query",
  );
  const invalidPublicFilter = runMiddleware(
    validatePublicDonationRequestListQuery,
    { status: "done" },
    "query",
  );
  const status = runMiddleware(
    validateDonationRequestStatus,
    { status: "canceled" },
    "body",
  );
  const invalidStatus = runMiddleware(
    validateDonationRequestStatus,
    { status: "pending", requesterId: "untrusted-id" },
    "body",
  );
  const validId = runMiddleware(
    validateDonationRequestId,
    { id: "0123456789abcdef01234567" },
    "params",
  );
  const invalidId = runMiddleware(
    validateDonationRequestId,
    { id: "not-an-object-id" },
    "params",
  );

  assert.deepEqual(list.locals.donationRequestQuery, {
    page: 2,
    limit: 25,
    status: "pending",
    bloodGroup: "A+",
  });
  assert.deepEqual(publicList.locals.donationRequestQuery, {
    page: 1,
    limit: 10,
  });
  assert.equal(invalidPublicFilter.error?.code, "VALIDATION_ERROR");
  assert.deepEqual(status.locals.donationRequestStatus, {
    status: "canceled",
  });
  assert.equal(invalidStatus.error?.code, "VALIDATION_ERROR");
  assert.equal(validId.locals.donationRequestId, "0123456789abcdef01234567");
  assert.equal(invalidId.error?.code, "VALIDATION_ERROR");
});
