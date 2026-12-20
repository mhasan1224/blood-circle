import assert from "node:assert/strict";
import test from "node:test";

import UserProfile from "../../../src/modules/users/models/user-profile.model.js";
import { searchPublicDonors } from "../../../src/modules/users/services/donor-search.service.js";
import { AppError } from "../../../src/shared/errors/app-error.js";
import { ERROR_CODES } from "../../../src/shared/errors/error-codes.js";

const profileFixture = (overrides = {}) => ({
  _id: { toString: () => "0123456789abcdef01234567" },
  name: "Donor One",
  avatar: "https://example.com/avatar.png",
  bloodGroup: "O+",
  district: "Dhaka",
  upazila: "Dhamrai",
  email: "private@example.com",
  authUserId: "private-auth-id",
  role: "donor",
  status: "active",
  passwordHash: "private-hash",
  session: "private-session",
  ...overrides,
});

const listQueryReturning = (result) => ({
  selectedFields: undefined,
  sortFields: undefined,
  skipped: undefined,
  limited: undefined,
  select(fields) {
    this.selectedFields = fields;
    return this;
  },
  sort(fields) {
    this.sortFields = fields;
    return this;
  },
  skip(value) {
    this.skipped = value;
    return this;
  },
  limit(value) {
    this.limited = value;
    return this;
  },
  lean: async () => result,
});

test("declares the documented compound donor-search index", () => {
  const indexes = UserProfile.schema.indexes().map(([fields]) => fields);

  assert.ok(
    indexes.some(
      (fields) =>
        fields.bloodGroup === 1 &&
        fields.district === 1 &&
        fields.upazila === 1,
    ),
  );
});

test("applies all criteria, active donor eligibility, pagination, and a safe projection", async (t) => {
  const query = listQueryReturning([profileFixture()]);
  const find = t.mock.method(UserProfile, "find", () => query);
  const countDocuments = t.mock.method(
    UserProfile,
    "countDocuments",
    async () => 26,
  );

  const result = await searchPublicDonors({
    bloodGroup: "O+",
    district: "Dhaka.*",
    upazila: "Dhamrai",
    page: 2,
    limit: 10,
  });

  const filter = find.mock.calls[0].arguments[0];
  assert.equal(filter.role, "donor");
  assert.equal(filter.status, "active");
  assert.equal(filter.bloodGroup, "O+");
  assert.ok(filter.district instanceof RegExp);
  assert.ok(filter.upazila instanceof RegExp);
  assert.equal(filter.district.flags, "i");
  assert.equal(filter.district.test("Dhaka.*"), true);
  assert.equal(filter.district.test("Dhaka East"), false);
  assert.equal(filter.upazila.test("dhamrai"), true);
  assert.equal(filter.upazila.test("Dhamrai Sadar"), false);
  assert.deepEqual(countDocuments.mock.calls[0].arguments[0], filter);
  assert.equal(query.selectedFields, "_id name avatar bloodGroup district upazila");
  assert.deepEqual(query.sortFields, { name: 1, _id: 1 });
  assert.equal(query.skipped, 10);
  assert.equal(query.limited, 10);
  assert.deepEqual(result.pagination, {
    page: 2,
    limit: 10,
    totalItems: 26,
    totalPages: 3,
  });
  assert.deepEqual(result.donors[0], {
    id: "0123456789abcdef01234567",
    name: "Donor One",
    avatar: "https://example.com/avatar.png",
    bloodGroup: "O+",
    district: "Dhaka",
    upazila: "Dhamrai",
  });
  for (const field of [
    "email",
    "authUserId",
    "role",
    "status",
    "passwordHash",
    "session",
  ]) {
    assert.equal(Object.hasOwn(result.donors[0], field), false);
  }
});

test("maps database failures to safe internal errors", async (t) => {
  t.mock.method(UserProfile, "find", () => {
    throw new Error("private database detail");
  });

  await assert.rejects(
    searchPublicDonors({
      bloodGroup: "O+",
      page: 1,
      limit: 10,
    }),
    (error) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.statusCode, 500);
      assert.equal(error.code, ERROR_CODES.INTERNAL_SERVER_ERROR);
      assert.equal(error.message.includes("private database detail"), false);
      return true;
    },
  );
});
