import assert from "node:assert/strict";
import test from "node:test";

import UserProfile from "../../../src/modules/users/models/user-profile.model.js";
import {
  getAdminUserList,
  promoteUserRole,
  updateUserStatus,
} from "../../../src/modules/users/services/admin-user.service.js";
import { AppError } from "../../../src/shared/errors/app-error.js";
import { ERROR_CODES } from "../../../src/shared/errors/error-codes.js";

const profileFixture = (overrides = {}) => ({
  _id: { toString: () => "0123456789abcdef01234567" },
  authUserId: "auth-user-2",
  name: "Donor Two",
  email: "donor@example.com",
  avatar: null,
  bloodGroup: "O+",
  district: "Dhaka",
  upazila: "Dhanmondi",
  role: "donor",
  status: "active",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-02T00:00:00.000Z"),
  password: "must-not-escape",
  passwordHash: "must-not-escape",
  session: "must-not-escape",
  token: "must-not-escape",
  ...overrides,
});

const adminFixture = () => ({
  id: "admin-auth-user",
  profileId: "fedcba987654321001234567",
  role: "admin",
  status: "active",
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

const singleQueryReturning = (result) => ({
  selectedFields: undefined,
  select(fields) {
    this.selectedFields = fields;
    return this;
  },
  lean: async () => result,
});

test("declares role and status indexes for admin user filtering", () => {
  const indexes = UserProfile.schema.indexes().map(([fields]) => fields);

  assert.ok(indexes.some((fields) => fields.role === 1));
  assert.ok(indexes.some((fields) => fields.status === 1));
  assert.ok(indexes.some((fields) => fields["volunteerApplication.status"] === 1));
});

test("lists filtered users with pagination and safe profile serialization", async (t) => {
  const query = listQueryReturning([
    profileFixture({
      authUserId: "private-auth-id",
      passwordHash: "private-hash",
      session: "private-session",
    }),
  ]);
  const find = t.mock.method(UserProfile, "find", () => query);
  const countDocuments = t.mock.method(
    UserProfile,
    "countDocuments",
    async () => 26,
  );

  const result = await getAdminUserList(adminFixture(), {
    status: "blocked",
    role: "donor",
    page: 2,
    limit: 10,
  });

  assert.deepEqual(find.mock.calls[0].arguments[0], {
    status: "blocked",
    role: "donor",
  });
  assert.deepEqual(countDocuments.mock.calls[0].arguments[0], {
    status: "blocked",
    role: "donor",
  });
  assert.equal(query.skipped, 10);
  assert.equal(query.limited, 10);
  assert.deepEqual(query.sortFields, { createdAt: -1, _id: -1 });
  assert.deepEqual(result.pagination, {
    page: 2,
    limit: 10,
    totalItems: 26,
    totalPages: 3,
  });
  assert.deepEqual(Object.keys(result.users[0]), [
    "id",
    "name",
    "email",
    "avatar",
    "bloodGroup",
    "district",
    "upazila",
    "role",
    "status",
    "volunteerApplication",
    "createdAt",
    "updatedAt",
  ]);
  assert.deepEqual(result.users[0].volunteerApplication, {
    status: "not_applied",
    submittedAt: null,
    reviewedAt: null,
  });
  assert.equal(Object.hasOwn(result.users[0], "authUserId"), false);
  assert.equal(Object.hasOwn(result.users[0], "passwordHash"), false);
  assert.equal(Object.hasOwn(result.users[0], "session"), false);
  assert.equal(Object.hasOwn(result.users[0], "token"), false);
});

test("rejects non-admin service callers", async () => {
  await assert.rejects(
    getAdminUserList({ role: "donor" }, { page: 1, limit: 10 }),
    (error) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.statusCode, 403);
      assert.equal(error.code, ERROR_CODES.FORBIDDEN);
      return true;
    },
  );
});

test("blocks only an active account with an atomic status filter", async (t) => {
  const query = singleQueryReturning(profileFixture({ status: "blocked" }));
  const findOneAndUpdate = t.mock.method(
    UserProfile,
    "findOneAndUpdate",
    () => query,
  );

  const result = await updateUserStatus(
    adminFixture(),
    "0123456789abcdef01234567",
    "blocked",
  );

  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[0], {
    _id: "0123456789abcdef01234567",
    status: "active",
  });
  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[1], {
    $set: { status: "blocked" },
  });
  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[2], {
    new: true,
    runValidators: true,
  });
  assert.equal(result.status, "blocked");
  assert.equal(Object.hasOwn(result, "authUserId"), false);
});

test("unblocks only a blocked account", async (t) => {
  const query = singleQueryReturning(profileFixture({ status: "active" }));
  const findOneAndUpdate = t.mock.method(
    UserProfile,
    "findOneAndUpdate",
    () => query,
  );

  const result = await updateUserStatus(
    adminFixture(),
    "0123456789abcdef01234567",
    "active",
  );

  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[0], {
    _id: "0123456789abcdef01234567",
    status: "blocked",
  });
  assert.equal(result.status, "active");
});

test("rejects repeated status transitions", async (t) => {
  t.mock.method(UserProfile, "findOneAndUpdate", () =>
    singleQueryReturning(null),
  );
  t.mock.method(UserProfile, "findById", () =>
    singleQueryReturning(profileFixture({ status: "blocked" })),
  );

  await assert.rejects(
    updateUserStatus(
      adminFixture(),
      "0123456789abcdef01234567",
      "blocked",
    ),
    (error) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.statusCode, 409);
      assert.equal(error.code, ERROR_CODES.CONFLICT);
      return true;
    },
  );
});

test("returns not found when the target profile does not exist", async (t) => {
  t.mock.method(UserProfile, "findOneAndUpdate", () =>
    singleQueryReturning(null),
  );
  t.mock.method(UserProfile, "findById", () =>
    singleQueryReturning(null),
  );

  await assert.rejects(
    updateUserStatus(
      adminFixture(),
      "0123456789abcdef01234567",
      "blocked",
    ),
    (error) => error.code === ERROR_CODES.USER_NOT_FOUND,
  );
});

test("prevents an admin from blocking their own account", async (t) => {
  const findOneAndUpdate = t.mock.method(UserProfile, "findOneAndUpdate");

  await assert.rejects(
    updateUserStatus(
      adminFixture(),
      "fedcba987654321001234567",
      "blocked",
    ),
    (error) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.statusCode, 403);
      assert.equal(error.code, ERROR_CODES.FORBIDDEN);
      return true;
    },
  );
  assert.equal(findOneAndUpdate.mock.calls.length, 0);
});

test("prevents an admin from blocking their own account with an uppercase profile ID", async (t) => {
  const findOneAndUpdate = t.mock.method(UserProfile, "findOneAndUpdate");

  await assert.rejects(
    updateUserStatus(
      adminFixture(),
      "FEDCBA987654321001234567",
      "blocked",
    ),
    (error) => error.code === ERROR_CODES.FORBIDDEN,
  );
  assert.equal(findOneAndUpdate.mock.calls.length, 0);
});

test("approves a donor with a pending volunteer application through the role service", async (t) => {
  const query = singleQueryReturning(
    profileFixture({
      role: "volunteer",
      volunteerApplication: {
        status: "approved",
        submittedAt: new Date("2026-01-03T00:00:00.000Z"),
        reviewedAt: new Date("2026-01-04T00:00:00.000Z"),
        history: [],
      },
    }),
  );
  const findOneAndUpdate = t.mock.method(
    UserProfile,
    "findOneAndUpdate",
    () => query,
  );

  const result = await promoteUserRole(
    adminFixture(),
    "0123456789abcdef01234567",
    "volunteer",
  );

  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[0], {
    _id: "0123456789abcdef01234567",
    role: "donor",
    "volunteerApplication.status": "pending",
    status: "active",
  });
  const update = findOneAndUpdate.mock.calls[0].arguments[1];
  assert.deepEqual(Object.keys(update.$set).sort(), [
    "role",
    "volunteerApplication.reviewedAt",
    "volunteerApplication.reviewedByProfileId",
    "volunteerApplication.status",
  ]);
  assert.equal(update.$set.role, "volunteer");
  assert.equal(update.$set["volunteerApplication.status"], "approved");
  assert.equal(
    update.$set["volunteerApplication.reviewedByProfileId"],
    adminFixture().profileId,
  );
  assert.ok(update.$set["volunteerApplication.reviewedAt"] instanceof Date);
  assert.equal(update.$push["volunteerApplication.history"].status, "approved");
  assert.equal(result.role, "volunteer");
  assert.equal(result.volunteerApplication.status, "approved");
});

test("rejects volunteer promotion without a pending application and explains why", async (t) => {
  t.mock.method(UserProfile, "findOneAndUpdate", () =>
    singleQueryReturning(null),
  );
  t.mock.method(UserProfile, "findById", () =>
    singleQueryReturning(profileFixture({ role: "donor" })),
  );

  await assert.rejects(
    promoteUserRole(
      adminFixture(),
      "0123456789abcdef01234567",
      "volunteer",
    ),
    (error) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.statusCode, 409);
      assert.equal(error.code, ERROR_CODES.CONFLICT);
      assert.match(error.message, /pending volunteer application/i);
      return true;
    },
  );
});

test("promotes donors or volunteers to admin", async (t) => {
  const query = singleQueryReturning(profileFixture({ role: "admin" }));
  const findOneAndUpdate = t.mock.method(
    UserProfile,
    "findOneAndUpdate",
    () => query,
  );

  const result = await promoteUserRole(
    adminFixture(),
    "0123456789abcdef01234567",
    "admin",
  );

  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[0], {
    _id: "0123456789abcdef01234567",
    role: { $in: ["donor", "volunteer"] },
  });
  assert.equal(result.role, "admin");
});

test("promotes a volunteer to admin", async (t) => {
  const query = singleQueryReturning(
    profileFixture({ role: "admin" }),
  );
  const findOneAndUpdate = t.mock.method(
    UserProfile,
    "findOneAndUpdate",
    (filter) =>
      filter.role.$in.includes("volunteer")
        ? query
        : singleQueryReturning(null),
  );
  t.mock.method(UserProfile, "findById", () =>
    singleQueryReturning(profileFixture({ role: "volunteer" })),
  );

  const result = await promoteUserRole(
    adminFixture(),
    "0123456789abcdef01234567",
    "admin",
  );

  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[0], {
    _id: "0123456789abcdef01234567",
    role: { $in: ["donor", "volunteer"] },
  });
  assert.equal(result.role, "admin");
});

test("rejects invalid, repeated, and self role changes", async (t) => {
  t.mock.method(UserProfile, "findOneAndUpdate", () =>
    singleQueryReturning(null),
  );
  t.mock.method(UserProfile, "findById", () =>
    singleQueryReturning(profileFixture({ role: "admin" })),
  );

  await assert.rejects(
    promoteUserRole(
      adminFixture(),
      "0123456789abcdef01234567",
      "volunteer",
    ),
    (error) => error.statusCode === 409,
  );

  await assert.rejects(
    promoteUserRole(
      adminFixture(),
      "fedcba987654321001234567",
      "volunteer",
    ),
    (error) => error.code === ERROR_CODES.FORBIDDEN,
  );
});

test("prevents an admin from changing their own role with an uppercase profile ID", async (t) => {
  const findOneAndUpdate = t.mock.method(UserProfile, "findOneAndUpdate");

  await assert.rejects(
    promoteUserRole(
      adminFixture(),
      "FEDCBA987654321001234567",
      "volunteer",
    ),
    (error) => error.code === ERROR_CODES.FORBIDDEN,
  );
  assert.equal(findOneAndUpdate.mock.calls.length, 0);
});

test("maps database failures to safe internal errors", async (t) => {
  t.mock.method(UserProfile, "find", () => {
    throw new Error("private database detail");
  });

  await assert.rejects(
    getAdminUserList(adminFixture(), { page: 1, limit: 10 }),
    (error) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.statusCode, 500);
      assert.equal(error.code, ERROR_CODES.INTERNAL_SERVER_ERROR);
      assert.equal(error.message.includes("private database detail"), false);
      return true;
    },
  );
});
